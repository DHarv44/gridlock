// The children's home's choir out caroling (docs/SPRINT.md 49; the universe's ChoirSpec): while
// their songs are in season (December, for Bayhaven's), now and then of an afternoon a few of the
// Home's kids and one of its staff turn up in a quiet neighborhood near a player, walk the sidewalks
// door to door, stand at each door and sing one of their own songs (the station's songs by their
// artist, read from its tracks.json), then go home. Everyone near hears the same song from them
// (the snapshot's `ch`). The kids hold lit candles while they're at it (Ped.candle). A player who
// walks up to them on foot gets the feature (El Gordo) next, unless it's already on; once it's sung,
// `onFeature` is told who it was for (El Gordo de Navidad asks them then, docs/SANTA.md: not yet).
// Trouble nearby, and the kids run to the grown-up (kidMinds.ts scare), who takes them all home.
// The kids can never be hurt, here as anywhere (shared/kids.ts).
import { dateOf } from '../../../shared/calendar';
import { dist } from '../../../shared/math';
import { PEDS, RADIO, RULES, UNIVERSE, ZONES } from '../../../shared/packs';
import type { ChoirSpec } from '../../../shared/packs/types';
import type { ChoirSong } from '../../../shared/protocol';
import { inSeason } from '../../../shared/radioSeason';
import { DIR_VEC, type Dir, type Lot } from '../../../shared/world/cityTypes';
import { footDestination } from '../ai/commute';
import { setTask } from '../ai/tasks';
import type { Census } from '../census';
import type { Ped } from '../entities';
import { removePed, spawnPed } from '../factory';
import { streamFor, withRng } from '../ownRng';
import { roomCatalog } from '../../roomCatalog';
import { assetIndex } from '../../assetIndex';
import type { StationList } from '../../../shared/radioSchedule';
import { inSight } from '../systems/sightLines';
import type { World } from '../world';
import { careLot } from './kidPlaces';
import type { Kid } from './kidMinds';

/** A song of theirs: the file in the station's folder, its title and length (s). */
export interface Song { file: string; title: string; dur: number }

/** What the choir needs of the kids out in town (kidLife.ts). */
export interface KidsOut {
  /** The Home's kids not out already. */
  carolers(): import('../census').Resident[];
  /** One of them out at (x, y), going home to the Home if anything happens. */
  bringOut(r: import('../census').Resident, x: number, y: number, angle: number): { p: Ped; k: Kid } | undefined;
  kidOf(id: number): Kid | undefined;
}

/** How near a player on foot calls for the feature (m); heard this far off (m, client audio/choirSong.ts
 *  fades it in from there); doors this far apart at most (m); where they turn up around a player (m). */
const NEAR = 14, HEAR = 90, NEXT_DOOR = 45, AROUND = [35, 110] as const;
/** Game minutes between outings; real s the kids get to their places at a door before singing. */
const REST = 120, GATHER = 8;

interface Outing {
  lead: number;
  kids: number[];
  /** The doors (lots) they sing at, and the one they're at or going to. */
  doors: number[];
  door: number;
  phase: 'walk' | 'gather' | 'sing' | 'home';
  until: number;
  song?: Song & { start: number; ends: number };
  /** The feature, called for by a player walking up (sung next). */
  next?: Song;
  /** Players who've walked up (called for the feature once each), and those the feature's for. */
  heard: Set<number>;
  listeners: Set<number>;
  turn: number;
}

const hash = (n: number) => { let h = Math.imul(n ^ 0x63686f69, 0x297a2d39); h ^= h >>> 15; return (Math.imul(h, 0x85ebca6b) ^ (h >>> 13)) >>> 0; };

export class Choir {
  private outing: Outing | null = null;
  /** Outings set off today (game day), and the game time (min since day 0) the next may. */
  private day = -1;
  private today = 0;
  private after = 0;
  private list: Song[] = [];
  private listAt = -Infinity;
  private listMonth = 0;
  /** Told who the feature was for, once it's been sung to them (the El Gordo mission's ask, later). */
  onFeature?: (players: number[]) => void;

  constructor(private w: World, private census: Census, private out: KidsOut, readonly spec: ChoirSpec | undefined = UNIVERSE.choir) {}

  /** Out caroling now (the grown-up's ped id, the kids', the doors and where they're at). */
  get now(): Readonly<Outing> | null { return this.outing; }

  private local?: StationList;
  private scannedAt = -Infinity;
  private pending?: Promise<void>;

  /** Hosted rooms use the lobby catalog. In standalone rooms a cold scan can
   * read dozens of audio files. Keep it off the simulation thread too. */
  prepareSongs(): Promise<void> | undefined {
    const spec = this.spec;
    if (!spec || roomCatalog() || this.w.time - this.scannedAt < 60) return this.pending;
    if (this.pending) return this.pending;
    this.scannedAt = this.w.time;
    this.pending = assetIndex('stations', {
      id: UNIVERSE.id + '/choir/' + spec.station, contentDir: UNIVERSE.contentDir,
      radio: RADIO.filter(s => s.id === spec.station),
    }).then(stations => {
      this.local = stations[spec.station];
      this.listAt = -Infinity;
    }).catch(err => console.warn('[choir] station scan failed', err))
      .finally(() => { this.pending = undefined; });
    return this.pending;
  }

  /** Their songs in season this month (read from the station's tracks.json, again every minute or so). */
  songs(): Song[] {
    const w = this.w, spec = this.spec;
    if (!spec) return [];
    const month = dateOf(w.calendarDay, w.gameMinutes, w.calendar).month;
    const catalog = roomCatalog();
    if (!catalog) void this.prepareSongs();
    const station = catalog ? catalog[spec.station] : this.local;
    if (!station || (w.time - this.listAt < 60 && month === this.listMonth)) return this.list;
    this.listAt = w.time;
    this.listMonth = month;
    this.list = (station?.songs ?? []).filter((t) => t.artist === spec.artist && inSeason(t.file, month)).map((t) => ({ file: t.file, title: t.title ?? t.file, dur: t.dur }));
    return this.list;
  }

  /** Around a player at (x, y) (kidLife.ts keep): now and then, in season and in the afternoon, out they come. */
  keep(x: number, y: number): void {
    const w = this.w, spec = this.spec;
    if (!spec || this.outing) return;
    const day = w.gameDay, minutes = day * 1440 + w.gameMinutes;
    if (day !== this.day) { this.day = day; this.today = 0; }
    if (this.today >= hash(day + w.seed) % (spec.perDay + 1) || minutes < this.after) return;
    if (w.gameMinutes < spec.hours[0] || w.gameMinutes >= spec.hours[1]) return;
    if (!spec.zones.includes(ZONES[w.map.zoneAt(x, y)]?.id ?? '') || !this.songs().length) return;
    if (this.goOut(x, y)) { this.today++; this.after = minutes + REST; }
  }

  /** Out caroling in the streets around (x, y), now: false if there's nowhere (or nobody) to. */
  goOut(x: number, y: number): boolean {
    const w = this.w, spec = this.spec, home = careLot(w);
    const lead = spec ? PEDS.findIndex((p) => p.id === spec.leader) : -1;
    if (!spec || this.outing || home === undefined || lead < 0 || !this.songs().length) return false;
    const kids = this.out.carolers();
    if (kids.length < 2) return false;
    const rng = streamFor(w, 'choir');
    return withRng(w, rng, () => {
      const doors = this.route(x, y, rng.int(spec.doors[0], spec.doors[1]));
      if (!doors.length) return false;
      const start = footDestination(w, doors[0]).entrance;
      const p = spawnPed(w, lead, start.x, start.y, rng.next() * Math.PI * 2);
      const staff = this.census.residents.filter((r) => !r.deceased && !r.moved && r.job?.lot === home);
      const who = staff.length ? rng.pick(staff) : undefined;
      if (who?.identity) { p.npcName = who.identity.name; p.npcGender = who.identity.gender; }
      const o: Outing = { lead: p.id, kids: [], doors, door: 0, phase: 'walk', until: 0, heard: new Set(), listeners: new Set(), turn: rng.int(0, 99) };
      const n = Math.min(kids.length, rng.int(spec.kids[0], spec.kids[1]));
      for (let i = 0; i < n; i++) {
        const a = rng.next() * Math.PI * 2;
        const got = this.out.bringOut(kids[i], start.x + Math.cos(a) * 1.2, start.y + Math.sin(a) * 1.2, a);
        if (!got) continue;
        got.k.mode = 'choir';
        got.k.parent = p.id;
        got.k.choir = { slot: o.kids.length };
        o.kids.push(got.p.id);
      }
      if (!o.kids.length) { removePed(w, p); return false; }
      this.outing = o;
      walkTo(w, p, doors[0]);
      return true;
    });
  }

  /** Doors to sing at around (x, y): homes in the choir's zones, each near the last, the first where
   *  nobody sees them turn up. */
  private route(x: number, y: number, count: number): number[] {
    const w = this.w, spec = this.spec!;
    const homes = w.city.lots.filter((l) => homeLot(w, l, spec) && dist(mid(l).x, mid(l).y, x, y) < AROUND[1] + NEXT_DOOR * count);
    const first = homes.filter((l) => { const d = dist(mid(l).x, mid(l).y, x, y); return d > AROUND[0] && d < AROUND[1]; });
    for (let tries = 0; tries < 8 && first.length; tries++) {
      const lot = first.splice(w.rng.int(0, first.length - 1), 1)[0];
      const at = footDestination(w, lot.id).entrance;
      if (w.map.isWater(at.x, at.y) || (w.nearestPlayerDist2(at.x, at.y) < RULES.spawnRadius[0] ** 2 && inSight(w, at.x, at.y))) continue;
      const doors = [lot.id];
      while (doors.length < count) {
        const last = mid(w.city.lots[doors[doors.length - 1]]);
        let best = -1, bd = NEXT_DOOR;
        for (const h of homes) {
          const d = dist(mid(h).x, mid(h).y, last.x, last.y);
          if (d > 8 && d < bd && !doors.includes(h.id)) { bd = d; best = h.id; }
        }
        if (best < 0) break;
        doors.push(best);
      }
      return doors;
    }
    return [];
  }

  /** Twice a second (kidLife.ts update): the outing along, and the feature called for. */
  update(): void {
    const w = this.w, o = this.outing;
    if (!o) return;
    const lead = w.peds.get(o.lead);
    if (!lead || lead.dead) { this.end(o); return; }
    const kids = o.kids.map((id) => ({ p: w.peds.get(id), k: this.out.kidOf(id) })).filter((x): x is { p: Ped; k: Kid } => !!x.p && !!x.k);
    const singing = kids.filter((x) => x.k.mode === 'choir');
    for (const { p, k } of kids) p.candle = k.mode === 'choir' && o.phase !== 'home';
    if (!singing.length && o.phase !== 'home') { this.goHome(o, lead, true); return; }
    // Trouble: a kid's run to the grown-up crying, or the grown-up's running for it. All home.
    const task = lead.ai?.task;
    if (o.phase !== 'home' && (singing.length < kids.length || task === 'flee' || task === 'cower')) {
      for (const { k } of singing) { k.mode = 'follow'; k.choir = undefined; }
      this.goHome(o, lead, true);
      return;
    }
    if (o.phase !== 'home') this.listen(o, lead);
    switch (o.phase) {
      case 'walk':
        if (lead.arrivedAt === o.doors[o.door]) this.gather(o, lead, singing.map((x) => x.k));
        return;
      case 'gather': {
        const there = singing.every(({ p, k }) => !k.choir?.at || dist(p.body.x, p.body.y, k.choir.at.x, k.choir.at.y) < 1.2);
        if (there || w.time >= o.until) this.sing(o);
        return;
      }
      case 'sing':
        if (!o.song || w.time < o.song.ends) return;
        if (o.song.title === this.spec!.feature && o.listeners.size) { this.onFeature?.([...o.listeners]); o.listeners.clear(); }
        o.song = undefined;
        if (o.next) { this.sing(o); return; }
        for (const { k } of singing) if (k.choir) k.choir.at = undefined;
        if (++o.door >= o.doors.length) { this.goHome(o, lead, false); return; }
        o.phase = 'walk';
        walkTo(w, lead, o.doors[o.door]);
        return;
      case 'home':
        if (lead.arrivedAt === careLot(w)) { removePed(w, lead); this.end(o); }
    }
  }

  /** Players on foot walking up: the feature next (unless it's on now: they hear it), once each. */
  private listen(o: Outing, lead: Ped): void {
    const w = this.w, feature = this.songs().find((s) => s.title === this.spec!.feature);
    if (!feature) return;
    for (const pl of w.players.values()) {
      const p = w.peds.get(pl.pid);
      if (!p || p.dead || p.vehicle || o.heard.has(pl.pid) || dist(p.body.x, p.body.y, lead.body.x, lead.body.y) > NEAR) continue;
      o.heard.add(pl.pid);
      o.listeners.add(pl.pid);
      if (o.song?.title !== feature.title) o.next = feature;
    }
  }

  /** At a door: the kids in a line facing it, the grown-up at their end. */
  private gather(o: Outing, lead: Ped, kids: Kid[]): void {
    const w = this.w, lot = w.city.lots[o.doors[o.door]], door = footDestination(w, lot.id).entrance;
    const [fx, fy] = lot.front >= 0 ? DIR_VEC[lot.front as Dir] : [0, 1];
    const tx = -fy, ty = fx, face = Math.atan2(-fy, -fx), n = kids.length;
    kids.forEach((k, i) => {
      const s = (i - (n - 1) / 2) * 0.85;
      if (k.choir) k.choir.at = { x: door.x + fx * 3 + tx * s, y: door.y + fy * 3 + ty * s, angle: face };
    });
    const s = ((n + 1) / 2) * 0.85;
    lead.commute = undefined;
    setTask(lead, 'stand');
    lead.ai!.post = { x: door.x + fx * 2.4 + tx * s, y: door.y + fy * 2.4 + ty * s, angle: face, run: false, exact: true };
    o.phase = 'gather';
    o.until = w.time + GATHER;
  }

  /** The next song: the feature if a player's called for it, else their next in turn. */
  private sing(o: Outing): void {
    const songs = this.songs();
    const song = o.next ?? songs[o.turn++ % Math.max(1, songs.length)];
    o.next = undefined;
    if (!song) { o.phase = 'sing'; return; }
    o.song = { ...song, start: Date.now(), ends: this.w.time + song.dur };
    o.phase = 'sing';
  }

  /** Done (or trouble: `run`): the grown-up heads back to the Home, the kids behind. */
  private goHome(o: Outing, lead: Ped, run: boolean): void {
    const home = careLot(this.w);
    o.phase = 'home';
    o.song = undefined;
    o.next = undefined;
    for (const id of o.kids) { const p = this.w.peds.get(id); if (p) p.candle = false; }
    if (home === undefined) { this.end(o); return; }
    walkTo(this.w, lead, home, run);
  }

  private end(o: Outing): void {
    for (const id of o.kids) { const p = this.w.peds.get(id); if (p) p.candle = false; }
    if (this.outing === o) this.outing = null;
  }

  /** What a player hears of them (the snapshot's `ch`): their song, if they're within earshot. */
  wire(at: { x: number; y: number } | undefined): ChoirSong | undefined {
    const o = this.outing, lead = o && this.w.peds.get(o.lead);
    if (!o?.song || !lead || !at || dist(at.x, at.y, lead.body.x, lead.body.y) > HEAR) return undefined;
    return { lead: o.lead, st: this.spec!.station, file: o.song.file, start: o.song.start, dur: o.song.dur };
  }
}

const mid = (l: Lot) => ({ x: (l.rect.x0 + l.rect.x1) / 2, y: (l.rect.y0 + l.rect.y1) / 2 });

/** A home on a street in the choir's zones: somewhere to sing at the door. */
function homeLot(w: World, l: Lot, spec: ChoirSpec): boolean {
  return l.use === 'building' && !!l.building && l.front >= 0 && l.service === undefined && l.property === undefined
    && (l.building.kind === 'house' || l.building.kind === 'block') && spec.zones.includes(ZONES[l.zone]?.id ?? '');
}

/** Off along the sidewalks to a lot's door. */
function walkTo(w: World, p: Ped, lot: number, run = false): void {
  setTask(p, 'wander');
  p.ai!.post = null;
  p.arrivedAt = undefined;
  p.commute = { ...footDestination(w, lot), ...(run ? { urgentPickup: true } : {}) };
}
