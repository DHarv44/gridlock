// Radio: lists each station's tracks with their lengths (the broadcast schedule in
// shared/radioSchedule.ts is built from them) and serves the files with range requests. A station's
// folder is <universe contentDir>/radio/<station id>/ in the project (Bayhaven: content/radio/).
// Folders are read on each request, so dropping a new song in is enough. One server hosts every
// universe, so the universe comes with each request (?u= / the path). Each station plays only the
// commercials in its own folder. Songs may also sit one subfolder down (holliday/Christmas/).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { assetIndex } from './assetIndex';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { basename, extname, join, resolve } from 'node:path';
import type { Universe } from '../shared/packs';
import type { RadioListing, RadioTrack, StationList } from '../shared/radioSchedule';
import { audioDuration } from './audioDuration';
import { pipeFile } from './httpFiles';

const TYPES: Record<string, string> = { '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav' };

/** A new one each time the server starts: which station each car comes tuned to (RadioListing). */
const SALT = Math.floor(Math.random() * 2 ** 32) >>> 0;

/** What the listing needs of a universe: where its content is and its stations. */
type Radioed = Pick<Universe, 'contentDir' | 'radio'>;

const rootOf = (u: Radioed) => resolve(process.cwd(), u.contentDir, 'radio');

function folders(u: Radioed): Record<string, string> {
  return Object.fromEntries(u.radio.map((s) => [s.id, join(rootOf(u), s.id)]));
}

/** A URL path part, decoded; '' when it can't be (a stray `%`), which no file is called. */
export function decodePart(s: string): string {
  try { return decodeURIComponent(s); } catch { return ''; }
}

/** The audio files in a folder, sorted. */
export function tracks(dir: string): string[] {
  try { return readdirSync(dir).filter((f) => TYPES[extname(f).toLowerCase()] && statSync(join(dir, f)).isFile()).sort(); } catch { return []; }
}

/** Path → [size, mtime, seconds]: a file is only read again when it changes. */
const durations = new Map<string, [number, number, number | null]>();

export function lengthOf(full: string): number | null {
  const st = statSync(full);
  const hit = durations.get(full);
  if (hit && hit[0] === st.size && hit[1] === st.mtimeMs) return hit[2];
  const d = audioDuration(readFileSync(full), extname(full).toLowerCase());
  if (d === null) console.warn(`[radio] can't read the length of ${full}; it won't be broadcast`);
  durations.set(full, [st.size, st.mtimeMs, d]);
  return d;
}

/** Commercials (idents, jingles, ads) sit in this subfolder of a station's folder. */
const ADS = 'commercials';

/** A station's other subfolders, one level down (e.g. holliday/Christmas/): their songs play with
 *  the ones at the top, named in tracks.json by their path in the station's folder
 *  ("Christmas/Song.m4a"). A station with none plays just its top-level songs. */
function songFolders(dir: string): string[] {
  try { return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== ADS).map((e) => e.name).sort(); } catch { return []; }
}

/** Tracks in a folder with their lengths; `prefix` is the path the client asks for them by. */
function listed(dir: string, prefix: string): RadioTrack[] {
  return tracks(dir).flatMap((f) => {
    const dur = lengthOf(join(dir, f));
    return dur && dur > 1 ? [{ file: prefix + f, dur: Math.round(dur * 1000) / 1000 }] : [];
  });
}

/** A song's names in tracks.json; `from` borrows it from another station's folder (see `lent`). */
type Named = { title?: string; artist?: string; album?: string; from?: string };

/** Song names: <radio>/<station>/tracks.json (file → { title, artist, album, from }). */
function names(dir: string): Record<string, Named> {
  try { return JSON.parse(readFileSync(join(dir, 'tracks.json'), 'utf8')) as Record<string, Named>; } catch { return {}; }
}

/** Where `file` ("Song.m4a" or "Folder/Song.m4a") is in a station's folder, if that station lists it. */
function songIn(station: string, file: string): string {
  const [a, b, ...rest] = file.split('/');
  if (rest.length || !a) return '';
  if (b === undefined) return tracks(station).includes(a) ? join(station, a) : '';
  return a !== ADS && songFolders(station).includes(a) && tracks(join(station, a)).includes(b) ? join(station, a, b) : '';
}

/** A song a station plays from another station's folder, so the file isn't stored twice: its own
 *  tracks.json names it by the path in that folder with `from` (kiss: "Christmas/Ho.m4a" from
 *  holliday). '' unless `from` is another of the universe's stations and really has the file. */
function lent(all: Record<string, string>, station: string, file: string): string {
  const m = Object.hasOwn(names(station), file) ? names(station)[file] : undefined;
  const from = typeof m?.from === 'string' && Object.hasOwn(all, m.from) ? all[m.from] : '';
  return from && from !== station ? songIn(from, file) : '';
}

/** Every station's songs (named) and its own commercials with lengths: what the broadcast is built
 *  from. A station only ever plays its own commercials; one with none has no breaks. */
export function playlists(u: Radioed): Record<string, StationList> {
  const all = folders(u);
  return Object.fromEntries(Object.entries(all).map(([id, dir]) => {
    const meta = names(dir);
    const borrowed = Object.keys(meta).flatMap((file) => {
      const full = lent(all, dir, file), dur = full ? lengthOf(full) : null;
      return dur && dur > 1 ? [{ file, dur: Math.round(dur * 1000) / 1000 }] : [];
    });
    const songs = [...listed(dir, ''), ...songFolders(dir).flatMap((sub) => listed(join(dir, sub), `${sub}/`)), ...borrowed].map((t) => {
      const m = meta[t.file];
      return { ...t, title: typeof m?.title === 'string' ? m.title : t.file.replace(/\.[^.]+$/, ''), ...(typeof m?.artist === 'string' ? { artist: m.artist } : {}),
        ...(typeof m?.album === 'string' ? { album: m.album } : {}) };
    });
    return [id, { songs, ads: listed(join(dir, ADS), `${ADS}/`) }];
  }));
}

/** Handles /api/radio?u=<universe> and /radio/<universe>/<station>/<file>; false if not ours. */
export function radioRoutes(req: IncomingMessage, res: ServerResponse, url: URL, universes: Map<string, Universe>): boolean {
  const path = url.pathname;
  if (path === '/api/radio/now') {
    // Tiny on purpose: clients time a few of these round trips to line their clocks up.
    res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify({ now: Date.now() }));
    return true;
  }
  if (path === '/api/radio') {
    // `now` lets clients line their clocks up with the server's, so everyone hears the same moment.
    const u = universes.get(url.searchParams.get('u') ?? '');
    if (!u) { res.writeHead(404).end(); return true; }
    void assetIndex('stations', u).then((stations) => {
      if (res.destroyed) return;
      const body: RadioListing = { now: Date.now(), salt: SALT, stations };
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(body));
    }).catch((err) => {
      console.error('[catalog] lookup failed:', err);
      if (!res.destroyed && !res.headersSent) res.writeHead(503).end();
    });
    return true;
  }
  if (!path.startsWith('/radio/')) return false;
  // /radio/<universe>/<station>/<file>, /radio/<universe>/<station>/commercials/<file> or
  // /radio/<universe>/<station>/<song folder>/<file>
  const parts = path.split('/');
  const u = universes.get(parts[2] ?? '');
  // Only the universe's own stations (a station named `constructor` is none).
  const all = u ? folders(u) : {}, id = parts[3] ?? '';
  const station = Object.hasOwn(all, id) ? all[id] : '';
  // A subfolder only if it is one the station's folder really holds: nothing outside it.
  const sub = parts.length === 6 ? decodePart(parts[4] ?? '') : '';
  const inSub = !!station && sub !== '' && sub !== ADS && songFolders(station).includes(sub);
  const dir = station && (sub === ADS ? join(station, ADS) : inSub ? join(station, sub) : parts.length === 5 ? station : '');
  const file = basename(decodePart(parts[parts.length - 1] ?? ''));
  // Only files the listing would show: no paths outside the station's folders, or another station's
  // song unless this one's tracks.json borrows it.
  const full = dir && tracks(dir).includes(file) ? join(dir, file) : station ? lent(all, station, parts.slice(4).map(decodePart).join('/')) : '';
  if (!full) { res.writeHead(404).end(); return true; }
  serveAudio(req, res, full);
  return true;
}

/** Streams an audio file, honoring range requests (seeking, and browsers loading in pieces). */
export function serveAudio(req: IncomingMessage, res: ServerResponse, full: string): void {
  const file = basename(full);
  const size = statSync(full).size;
  const type = TYPES[extname(file).toLowerCase()];
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range) {
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(size - 1, Number(range[2])) : size - 1;
    if (start >= size || start > end) { res.writeHead(416, { 'content-range': `bytes */${size}` }).end(); return; }
    res.writeHead(206, { 'content-type': type, 'content-length': end - start + 1, 'content-range': `bytes ${start}-${end}/${size}`, 'accept-ranges': 'bytes' });
    pipeFile(res, full, { start, end });
    return;
  }
  res.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes' });
  pipeFile(res, full);
}
