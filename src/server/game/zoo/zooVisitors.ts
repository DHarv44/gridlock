// A zoo's visitors in the world (docs/ZOO.md slice 4b): as many as the book has in (game/zoo/zooBook.ts),
// up to the pack's `visitors.most` about the grounds while a player's near. Residents whose day out
// (game/outings.ts) is at the zoo come first, as themselves; the rest are out-of-towners. They come in
// at the gate and go round (zooTour.ts): along the promenade, a while at a pen's front looking in, a
// stop at a stand's counter. When their day out's over, the gates shut or the book has fewer in,
// they make for the gate and go. Anyone who runs off (a gunshot) is no longer the zoo's to walk.
import { npcObserved } from '../systems/streamIn';
import { pedIndex, PEDS, RULES, VEHICLES } from '../../../shared/packs';
import type { ZooSpec } from '../../../shared/packs/zooTypes';
import type { Grounds } from '../../../shared/world/grounds';
import type { ZooStands } from '../../../shared/zoo/stands';
import type { ZooPen } from '../../../shared/zoo/wellbeing';
import { setTask } from '../ai/tasks';
import { outAlone, type Resident } from '../census';
import type { Ped } from '../entities';
import { removePed, spawnPed } from '../factory';
import { outingAt } from '../outings';
import type { World } from '../world';
import { counterSpot, legsOut, legsTo, penSpot, type TourStop } from './zooTour';

/** A zoo as its visitors need it. */
export interface VisitBook { k: number; g: Grounds; spec: ZooSpec; pens: ZooPen[]; stands: ZooStands; inside: number; open: boolean }

interface Visitor { ped: number; resident?: Resident; legs: { x: number; y: number }[]; stop: TourStop | null; until: number; leaving: boolean }

/** How near (m) a player must be for the zoo to be walked, and how long (s) a look at a pen lasts. */
const NEAR = 200, LOOK: [number, number] = [12, 35], AT_COUNTER: [number, number] = [8, 16];

export class ZooVisitors {
  private walking = new Map<number, Visitor[]>();
  /** Residents whose day out is at each zoo (refreshed now and then). */
  private regulars = new Map<number, Resident[]>();
  private regularsAt = -Infinity;

  constructor(private w: World) {}

  /** Who's walking zoo `k` now (the test's and the office's count). */
  count(k: number): number { return this.walking.get(k)?.length ?? 0; }

  /** Each second or so. */
  update(books: VisitBook[]): void {
    const w = this.w;
    if (w.time - this.regularsAt > 120) this.findRegulars(books);
    for (const b of books) {
      const list = this.walking.get(b.k) ?? [];
      this.walking.set(b.k, list);
      const r = b.g.rect, mid = { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 };
      // Nobody near: the grounds empty of people to draw (residents back to the census as they were).
      if (w.nearestPlayerDist2(mid.x, mid.y) > NEAR * NEAR) { for (const v of list.splice(0)) this.gone(v, false); continue; }
      for (let i = list.length - 1; i >= 0; i--) if (!this.walk(b, list[i])) list.splice(i, 1);
      const want = b.open ? Math.min(b.spec.visitors.most, b.inside) : 0;
      // Too many about (the book's emptying, the gates shut): the longest in head off first.
      let staying = list.filter((v) => !v.leaving);
      for (const v of staying.slice(0, Math.max(0, staying.length - want))) this.leave(b, v);
      staying = list.filter((v) => !v.leaving);
      // One more through the gate a second. Like a place's staff they're its own, over the street's
      // share of people about (RULES.pedCapPerPlayer), so the pack's `most` is their budget; only the
      // world's own limit stops them.
      if (staying.length < want && w.peds.size < RULES.pedCap) {
        const v = this.arrive(b);
        if (v) list.push(v);
      }
    }
  }

  private findRegulars(books: VisitBook[]): void {
    this.regularsAt = this.w.time;
    const census = this.w.services?.census;
    for (const b of books) {
      const lot = this.w.city.services[b.g.place].lot;
      this.regulars.set(b.k, census ? census.residents.filter((r) => r.outings?.some((o) => o.lot === lot)) : []);
    }
  }

  /** Someone in at the gate: a resident whose day out this is, if one's free, else an out-of-towner. */
  private arrive(b: VisitBook): Visitor | null {
    const w = this.w, pool = w.services?.pool, lot = w.city.services[b.g.place].lot;
    const gate = legsOut(b.g, b.g.gate).at(-1)!;
    const resident = pool && (this.regulars.get(b.k) ?? []).find((r) => !r.deceased && !r.walk && outAlone(r) &&
      outingAt(r, w.gameMinutes) === lot && !pool.live(r) && !(this.walking.get(b.k) ?? []).some((v) => v.resident === r));
    const arch = resident?.archetype ? pedIndex(resident.archetype) : pedIndex(b.spec.visitors.tourist);
    if (arch < 0 || !PEDS[arch]) return null;
    const ped = spawnPed(w, arch, gate.x, gate.y);
    if (resident && pool) { pool.bind(resident, ped); resident.occupiedLot = lot; ped.arrivedAt = lot; }
    ped.persistent = true;
    const v: Visitor = { ped: ped.id, resident, legs: [], stop: null, until: 0, leaving: false };
    this.next(b, v, ped);
    return v;
  }

  /** A visitor's next stop: mostly another pen, now and then a stand's counter. */
  private next(b: VisitBook, v: Visitor, p: Ped): void {
    const rng = this.w.rng, counters = b.stands.map((_, s) => counterSpot(b.spec, b.g, b.stands, s)).filter((s): s is TourStop => !!s);
    let stop: TourStop;
    if (counters.length && rng.chance(0.25)) stop = rng.pick(counters);
    else {
      const p0 = rng.int(0, b.g.pens.length - 1), pen = b.pens[p0];
      const name = pen?.count ? VEHICLES.find((x) => x.id === pen.animal)?.name ?? pen.animal : 'empty pen';
      stop = penSpot(b.g, p0, rng.range(-3.5, 3.5), name);
      if (!pen?.count) stop.doing = 'Looking into an empty pen';
    }
    v.stop = stop;
    v.legs = legsTo(b.g, p.body, stop);
    this.go(p, v.legs[0], 'Walking round the zoo');
  }

  private go(p: Ped, at: { x: number; y: number }, doing: string, angle = 0): void {
    p.ai!.post = { x: at.x, y: at.y, angle, doing };
    if (p.ai!.task !== 'stand') setTask(p, 'stand');
  }

  /** Heads for the gate. */
  private leave(b: VisitBook, v: Visitor): void {
    const p = this.w.peds.get(v.ped);
    v.leaving = true; v.stop = null;
    if (!p) return;
    v.legs = legsOut(b.g, p.body);
    this.go(p, v.legs[0], 'Leaving the zoo');
  }

  /** One visitor's second: on to the next leg, a look, the next stop, or out. False: done with them. */
  private walk(b: VisitBook, v: Visitor): boolean {
    const w = this.w, p = w.peds.get(v.ped);
    if (!p || p.dead || p.vehicle || p.ai?.task !== 'stand' || !p.ai.post) {
      if (p && !p.dead) p.persistent = false; // they ran off, or got in a car: the town's now
      return false;
    }
    const lot = w.city.services[b.g.place].lot;
    if (!v.leaving && v.resident && outingAt(v.resident, w.gameMinutes) !== lot) this.leave(b, v); // their day out's over
    const post = p.ai.post, d = Math.hypot(p.body.x - post.x, p.body.y - post.y);
    if (d > 1.2) return true;
    if (v.legs.length > 1) { v.legs.shift(); this.go(p, v.legs[0], post.doing ?? ''); return true; }
    if (v.leaving) { this.gone(v, true); return false; }
    const stop = v.stop!;
    if (post.angle !== stop.angle || post.doing !== stop.doing) {
      // There: stand a while, looking in (or at the counter).
      const [a, z] = stop.doing.startsWith('At the') ? AT_COUNTER : LOOK;
      v.until = w.time + w.rng.range(a, z);
      p.ai.post = { x: post.x, y: post.y, angle: stop.angle, doing: stop.doing };
      return true;
    }
    if (w.time >= v.until) this.next(b, v, p);
    return true;
  }

  /** Off the grounds: a resident back to the census (to go home from the zoo, game/residentPool.ts);
   *  an out-of-towner out of the world. `seen`: they walked out the gate. */
  private gone(v: Visitor, seen: boolean): void {
    const w = this.w, p = w.peds.get(v.ped), pool = w.services?.pool;
    if (!p) return;
    if (npcObserved(w, p.body.x, p.body.y)) {
      p.persistent = false;
      if (p.ai?.task === 'stand') { p.ai.post = null; setTask(p, 'wander'); }
      return;
    }
    if (v.resident && pool && p.resident === v.resident) { pool.checkpoint(p); pool.unload(p); return; }
    if (seen) { p.ai!.post = null; p.persistent = false; setTask(p, 'wander'); return; } // out into town, the street's
    removePed(w, p);
  }
}
