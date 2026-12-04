// The bars' jukeboxes (world/tables.ts spots whose game is 'jukebox'). Walk up, pick one song or a
// handful from the catalogue (shared/jukebox.ts: the radio stations' songs) and pay for each: a
// dollar a song, more to have them played next. Each box plays its queue in order through the bar's
// speakers, everyone in the room hearing the same second (client audio/venueMusic.ts); with nothing
// queued the bar's radio comes back. Everyone is told when a box changes (and what each is playing
// when they join), so the room's music and the jukebox's screen agree.
import { RADIO, TABLES, UNIVERSE } from '../../../shared/packs';
import type { JukeboxNow, JukeboxPick, S2C } from '../../../shared/protocol';
import { type JukeboxSong, songOf } from '../../../shared/jukebox';
import type { StationList } from '../../../shared/radioSchedule';
import type { TableSpot } from '../../../shared/world/tables';
import { playlists } from '../../radio';
import type { Player } from '../entities';
import type { World } from '../world';
import { take } from './barSeats';

/** Songs one go can buy, and how many may wait on one box. */
const MAX_PICKS = 10, MAX_QUEUE = 30;
/** A breath between songs (ms), and how long the radio listing is trusted (ms) before it's read again. */
const GAP_MS = 1200, LISTING_MS = 60_000;
const REACH = 3.2;

interface Queued extends JukeboxPick { song: JukeboxSong }
interface Box { now: (Queued & { start: number }) | null; queue: Queued[] }

export class Jukeboxes {
  private boxes = new Map<number, Box>();
  private lists: Record<string, StationList> | null = null;
  private listedAt = 0;

  constructor(private w: World, private save: (pl: Player) => void) {}

  /** Is this message a jukebox's? */
  wants = (m: { op: string }): boolean => m.op === 'jbPlay';

  private listing(): Record<string, StationList> {
    const now = Date.now();
    if (!this.lists || now - this.listedAt > LISTING_MS) { this.lists = playlists({ contentDir: UNIVERSE.contentDir, radio: RADIO }); this.listedAt = now; }
    return this.lists;
  }

  /** At the box, or anywhere in the bar it's in. */
  private near(pl: Player, spot: TableSpot): boolean {
    const p = this.w.peds.get(pl.pid);
    if (!p || p.dead || p.vehicle) return false;
    const room = spot.interior === undefined ? undefined : this.w.city.interiors[spot.interior]?.room;
    if (room && p.body.x > room.x0 && p.body.x < room.x1 && p.body.y > room.y0 && p.body.y < room.y1) return true;
    return Math.hypot(p.body.x - spot.at.x, p.body.y - spot.at.y) <= REACH;
  }

  /** `k`: the songs' codes, in the order picked; `n` 1: played next (at the dearer price). */
  handle(pl: Player, msg: { table?: number; k?: number[]; n?: number }): void {
    const say = (t: string, kind: 'warn' | 'money' = 'warn') => this.w.notify(kind, t, pl);
    const spot = this.w.city.tables[Number(msg.table)];
    const spec = spot && TABLES[spot.spec];
    if (!spot || spec?.game !== 'jukebox') return;
    if (!this.near(pl, spot)) { say('Walk up to the jukebox first.'); return; }
    const lists = this.listing();
    const songs = (msg.k ?? []).slice(0, MAX_PICKS).map((c) => songOf(lists, Number(c))).filter((s): s is JukeboxSong => !!s);
    if (!songs.length) { say('Pick a song first.'); return; }
    const box = this.boxOf(spot.id);
    const room = MAX_QUEUE - box.queue.length;
    if (room <= 0) { say('The jukebox has a full queue. Give it a few songs.'); return; }
    const pick = songs.slice(0, room), next = msg.n === 1;
    const each = next ? spec.stakes[1] : spec.stakes[0], cost = each * pick.length;
    if (pl.cash + pl.bank < cost) { say(`That's $${cost}. You haven't got it.`); return; }
    take(pl, cost);
    this.save(pl);
    const by = pl.name;
    const items: Queued[] = pick.map((song) => ({ song, k: song.code, title: song.title, ...(song.artist ? { artist: song.artist } : {}), by, ...(next ? { next: true } : {}) }));
    // Played next: after anyone else who paid to jump, ahead of everyone who didn't.
    if (next) { const at = box.queue.findIndex((q) => !q.next); box.queue.splice(at < 0 ? box.queue.length : at, 0, ...items); }
    else box.queue.push(...items);
    say(`${pick.length === 1 ? `"${pick[0].title}"` : `${pick.length} songs`} on the jukebox${next ? ', played next' : ''}: $${cost}`, 'money');
    if (!box.now) this.advance(spot.id, box, Date.now());
    else this.send(spot.id, box);
  }

  private boxOf(id: number): Box {
    let b = this.boxes.get(id);
    if (!b) this.boxes.set(id, (b = { now: null, queue: [] }));
    return b;
  }

  /** The next song on, or silence (the radio) when there's none. */
  private advance(id: number, box: Box, at: number): void {
    const q = box.queue.shift();
    box.now = q ? { ...q, start: at } : null;
    this.send(id, box);
  }

  /** Every tick: a song that's finished gives way to the next. */
  update(): void {
    const now = Date.now();
    for (const [id, box] of this.boxes) {
      if (box.now && now >= box.now.start + box.now.song.dur * 1000 + GAP_MS) this.advance(id, box, now);
      if (!box.now && !box.queue.length) this.boxes.delete(id);
    }
  }

  private msg(id: number, box: Box | undefined): S2C {
    const n = box?.now;
    const now: JukeboxNow | null = n ? { k: n.k, title: n.title, ...(n.artist ? { artist: n.artist } : {}), by: n.by, ...(n.next ? { next: true } : {}), st: n.song.st, file: n.song.file, start: n.start, dur: n.song.dur } : null;
    const queue = (box?.queue ?? []).map(({ k, title, artist, by, next }) => ({ k, title, ...(artist ? { artist } : {}), by, ...(next ? { next } : {}) }));
    return { t: 'jukebox', table: id, now, queue };
  }

  private send(id: number, box: Box): void {
    const m = this.msg(id, box);
    for (const pl of this.w.players.values()) pl.send(m);
  }

  /** A player joining: every box that's playing. */
  sendTo(pl: Player): void {
    for (const [id, box] of this.boxes) pl.send(this.msg(id, box));
  }
}
