// The bars' jukeboxes (world/tables.ts spots whose game is 'jukebox'). Walk up, pick one song or a
// handful from the catalog (shared/jukebox.ts: the radio stations' songs) and pay for each: a
// dollar a song, more to have it played next; a song already waiting can be paid up to next too.
// Each box plays its queue (jukeboxQueue.ts: paid songs first, then everyone taking turns) through
// the bar's speakers, everyone in the room hearing the same second (client audio/venueMusic.ts);
// with nothing queued the bar's radio comes back. The bar's owner takes half of what the box earns
// (into the bar's safe, systems/business.ts) and can skip the song on or take one off the queue.
// The boxes are saved with the room. Everyone is told when a box changes (and what each is playing
// when they join), so the room's music and the jukebox's screen agree.
import { dateOf } from '../../../shared/calendar';
import { RADIO, TABLES, UNIVERSE } from '../../../shared/packs';
import type { JukeboxNow, S2C } from '../../../shared/protocol';
import { type JukeboxSong, songOf } from '../../../shared/jukebox';
import type { StationList } from '../../../shared/radioSchedule';
import type { TableSpot } from '../../../shared/world/tables';
import { roomCatalog } from '../../roomCatalog';
import { playlists } from '../../radio';
import type { Player } from '../entities';
import type { World } from '../world';
import { take } from './barSeats';
import { AGAIN_MS, type Box, loadBox, order, PER_PLAYER, type Queued, refusal, roomFor, type SavedBox, saveBox } from './jukeboxQueue';

/** Songs one go can buy, and how many may wait on one box. */
const MAX_PICKS = 10, MAX_QUEUE = 30;
/** A breath between songs (ms), and how long the radio listing is trusted (ms) before it's read again. */
const GAP_MS = 1200, LISTING_MS = 60_000;
const REACH = 3.2;
/** The bar owner's share of what the box takes. */
const OWNER_SHARE = 0.5;

export type JukeboxOp = { op: string; table?: number; k?: number[]; n?: number };

export class Jukeboxes {
  private boxes = new Map<number, Box>();
  private lists: Record<string, StationList> | null = null;
  private listedAt = 0;
  private seq = 0;

  /** `owners`: property id → its owner's key; `till` puts the owner's share in a bar's safe. */
  constructor(private w: World, private save: (pl: Player) => void, private owners: Map<number, string>,
    private till: (propId: number, dollars: number) => void, saved: SavedBox[] = []) {
    const now = Date.now();
    for (const s of saved) {
      const box = loadBox(s, (code) => songOf(this.listing(), code, undefined, this.w.salvage?.phase === 'awake'), now);
      this.boxes.set(s.id, box);
      this.seq = Math.max(this.seq, ...box.queue.map((q) => q.seq + 1));
    }
  }

  /** Is this message a jukebox's? */
  wants = (m: { op: string }): boolean => m.op.startsWith('jb');

  private listing(): Record<string, StationList> {
    const hosted = roomCatalog();
    if (hosted) return hosted;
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

  /** The bar a box stands in, as a property (its id), if it's one. */
  private barOf(spot: TableSpot): number | null {
    const it = spot.interior === undefined ? undefined : this.w.city.interiors[spot.interior];
    return it?.property ? it.place.id : null;
  }

  handle(pl: Player, msg: JukeboxOp): void {
    const say = (t: string, kind: 'warn' | 'money' = 'warn') => this.w.notify(kind, t, pl);
    const spot = this.w.city.tables[Number(msg.table)];
    const spec = spot && TABLES[spot.spec];
    if (!spot || spec?.game !== 'jukebox') return;
    if (!this.near(pl, spot)) { say('Walk up to the jukebox first.'); return; }
    const box = this.boxOf(spot.id), bar = this.barOf(spot);
    const owner = bar !== null && this.owners.get(bar) === pl.ownerKey;
    const codes = (msg.k ?? []).map(Number);
    const pay = (cost: number): boolean => {
      if (pl.cash + pl.bank < cost) { say(`That's $${cost}. You haven't got it.`); return false; }
      take(pl, cost);
      this.save(pl);
      if (bar !== null && this.owners.has(bar)) this.till(bar, Math.round(cost * OWNER_SHARE));
      return true;
    };

    if (msg.op === 'jbPlay') this.play(pl, spot, box, codes, msg.n === 1, pay, say);
    else if (msg.op === 'jbBump') {
      // One of yours already waiting, paid up to next.
      const q = box.queue.find((x) => x.song.code === codes[0] && x.who === pl.ownerKey && !x.next);
      // Already the next to play: nothing to pay for.
      if (!q || box.queue[0] === q || !pay(spec.stakes[1])) return;
      q.next = true;
      q.paid = Date.now();
      box.queue = order(box.queue);
      say(`"${q.title}" plays next: $${spec.stakes[1]}`, 'money');
    } else if (msg.op === 'jbSkip' && owner && box.now) {
      say(`Skipped "${box.now.title}".`, 'money');
      this.advance(spot.id, box, Date.now());
      return;
    } else if (msg.op === 'jbDrop' && owner) {
      const at = box.queue.findIndex((x) => x.song.code === codes[0]);
      if (at < 0) return;
      say(`Took "${box.queue[at].title}" off the jukebox.`, 'money');
      box.queue.splice(at, 1);
    } else return;
    if (!box.now) this.advance(spot.id, box, Date.now());
    else this.send(spot.id, box);
  }

  /** `codes`: the songs, in the order picked; `next`: played next (at the dearer price). */
  private play(pl: Player, spot: TableSpot, box: Box, codes: number[], next: boolean, pay: (cost: number) => boolean, say: (t: string, kind?: 'warn' | 'money') => void): void {
    const spec = TABLES[spot.spec], now = Date.now(), lists = this.listing();
    // Only songs in season (holiday songs in their months of the game's calendar: shared/radioSeason.ts).
    const month = dateOf(this.w.calendarDay, this.w.gameMinutes, this.w.calendar).month;
    const wanted = codes.slice(0, MAX_PICKS).map((c) => songOf(lists, c, month, this.w.salvage?.phase === 'awake')).filter((s): s is JukeboxSong => !!s);
    if (!wanted.length) { say('Pick a song first.'); return; }
    const queued: string[] = [], recent: string[] = [], seen = new Set<number>(), ok: JukeboxSong[] = [];
    for (const s of wanted) {
      if (seen.has(s.code)) continue;
      seen.add(s.code);
      const why = refusal(box, s.code, now);
      if (why === 'queued') queued.push(s.title); else if (why === 'recent') recent.push(s.title); else ok.push(s);
    }
    const yours = roomFor(box, pl.ownerKey), room = Math.min(yours, MAX_QUEUE - box.queue.length);
    const pick = ok.slice(0, room);
    const why = [queued.length ? `${list(queued)} ${queued.length === 1 ? 'is' : 'are'} already on` : '',
      recent.length ? `${list(recent)} played a little while ago` : '',
      ok.length > pick.length ? (yours <= room ? `you can have ${PER_PLAYER} songs waiting at once` : 'the queue is full') : ''].filter(Boolean).join('; ');
    if (!pick.length) { say(why ? `Not now: ${why}.` : 'Pick a song first.'); return; }
    const each = next ? spec.stakes[1] : spec.stakes[0], cost = each * pick.length;
    if (!pay(cost)) return;
    box.queue = order([...box.queue, ...pick.map((song): Queued => ({
      song, k: song.code, title: song.title, ...(song.artist ? { artist: song.artist } : {}), by: pl.name, who: pl.ownerKey, seq: this.seq++, ...(next ? { next: true, paid: now } : {}),
    }))]);
    say(`${pick.length === 1 ? `"${pick[0].title}"` : `${pick.length} songs`} on the jukebox${next ? ', played next' : ''}: $${cost}${why ? `. (${why}.)` : ''}`, 'money');
  }

  private boxOf(id: number): Box {
    let b = this.boxes.get(id);
    if (!b) this.boxes.set(id, (b = { now: null, queue: [], recent: new Map() }));
    return b;
  }

  /** The next song on, or silence (the radio) when there's none. */
  private advance(id: number, box: Box, at: number): void {
    const q = box.queue.shift();
    box.now = q ? { ...q, start: at } : null;
    if (q) box.recent.set(q.song.code, at);
    this.send(id, box);
  }

  /** Every tick: a song that's finished gives way to the next. */
  update(): void {
    const now = Date.now();
    for (const [id, box] of this.boxes) {
      if (box.now && now >= box.now.start + box.now.song.dur * 1000 + GAP_MS) this.advance(id, box, now);
      for (const [code, at] of box.recent) if (now - at > AGAIN_MS) box.recent.delete(code);
    }
  }

  /** The boxes, for the room's save. */
  saved(): SavedBox[] {
    const now = Date.now();
    return [...this.boxes].filter(([, b]) => b.now || b.queue.length || b.recent.size).map(([id, b]) => saveBox(id, b, now));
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
    for (const [id, box] of this.boxes) if (box.now || box.queue.length) pl.send(this.msg(id, box));
  }
}

const list = (titles: string[]) => (titles.length === 1 ? `"${titles[0]}"` : `${titles.length} of those`);
