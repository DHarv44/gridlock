// The jukebox's catalog as its screen browses it: genres (the music stations, packs RADIO), each
// with its albums (an artist's songs on one record), and every song by its code. Loaded once from
// the radio listing (/api/radio, the server's radio.ts) the first time a jukebox is opened.
import { RADIO, UNIVERSE } from '../../../shared/packs';
import { jukeboxCatalogue, type JukeboxSong } from '../../../shared/jukebox';
import type { RadioListing } from '../../../shared/radioSchedule';
import { awakened, currentSeason } from '../../game/season';
import { coverUrl } from './covers';

export interface Album { key: string; artist: string; title: string; st: string; songs: JukeboxSong[]; mins: number }
export interface Genre { st: string; name: string; freq: string; color: string; albums: Album[] }
export interface Catalog { genres: Genre[]; albums: Album[]; song: Map<number, JukeboxSong>; albumOf: Map<number, Album> }

let cat: Catalog | null = null;
let loading = false;
/** The game month it was made for: holiday songs are in it only in theirs (shared/radioSeason.ts). */
let catMonth = 0;
let catAwake = false;

/** The catalog, or null while it loads (asked for again on the next redraw). */
export function catalog(): Catalog | null {
  const month = currentSeason().month;
  if (cat && (catMonth !== month || catAwake !== awakened()) && !loading) cat = null;
  if (!cat && !loading) {
    loading = true;
    fetch(`/api/radio?u=${encodeURIComponent(UNIVERSE.id)}`).then((r) => r.json() as Promise<RadioListing>)
      .then((l) => {
        catMonth = month;
        catAwake = awakened();
        cat = build(jukeboxCatalogue(l.stations, month, catAwake));
        // Every sleeve drawn now, in the background, so browsing never waits on one.
        for (const al of cat.albums) coverUrl(al.artist, al.title, al.st);
      })
      .catch(() => { catMonth = month; cat = { genres: [], albums: [], song: new Map(), albumOf: new Map() }; })
      .finally(() => { loading = false; });
  }
  return cat;
}

function build(sections: ReturnType<typeof jukeboxCatalogue>): Catalog {
  const song = new Map<number, JukeboxSong>(), albumOf = new Map<number, Album>(), albums: Album[] = [];
  const genres = sections.map((s) => {
    const spec = RADIO.find((r) => r.id === s.station);
    const freq = s.name.match(/\d{2,3}\.\d/)?.[0] ?? '';
    const name = s.name.replace(freq, '').trim() || s.name;
    const byKey = new Map<string, Album>();
    for (const t of s.songs) {
      song.set(t.code, t);
      const artist = t.artist ?? 'Unknown artist', title = t.album ?? t.title;
      const key = `${s.station}|${artist}|${title}`;
      let al = byKey.get(key);
      if (!al) byKey.set(key, (al = { key, artist, title, st: s.station, songs: [], mins: 0 }));
      al.songs.push(t);
      al.mins += t.dur / 60;
      albumOf.set(t.code, al);
    }
    const list = [...byKey.values()].sort((a, b) => a.artist.localeCompare(b.artist));
    // A–Z lists an album on two stations once (its first station's) when they carry the same songs;
    // one with a song the other doesn't (an album split across stations) is listed too.
    for (const al of list) {
      const same = albums.find((o) => o.artist === al.artist && o.title === al.title);
      if (!same || al.songs.some((t) => !same.songs.some((s) => s.title === t.title))) albums.push(al);
    }
    return { st: s.station, name, freq, color: spec?.color ?? '#d9a441', albums: list };
  });
  albums.sort((a, b) => a.artist.localeCompare(b.artist));
  return { genres, albums, song, albumOf };
}

/** The albums featured on a box's home screen tonight: a handful, different each day and each bar. */
export function featured(c: Catalog, box: number, n = 10): Album[] {
  const day = Math.floor(Date.now() / 86_400_000);
  let s = (day * 9301 + box * 49297) % 233280;
  const pool = [...c.albums], out: Album[] = [];
  while (pool.length && out.length < n) { s = (s * 9301 + 49297) % 233280; out.push(pool.splice(s % pool.length, 1)[0]); }
  return out;
}

/** "3:48". */
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
