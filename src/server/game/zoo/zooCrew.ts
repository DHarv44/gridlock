// A zoo's staff in the world (docs/ZOO.md slices 3 and 4): census residents, not made-up people. Each
// head the book counts (ZooSpec.staff, job by job), and each stand's counter (ZooSpec.stands `sell`),
// is a post on the city's roster (serviceRoster.ts addPost), held by a resident who takes up its
// profession (its dress, title and shift), walks in for their shift and home after it. Taking one on
// hires someone looking for work; letting one go (or pulling a stand down) leaves them out of work
// (dropPost). On shift and arrived, they stand at their place:
// - the ticket seller at the office window;
// - the keepers and the vet about the keepers' yard;
// - the guards either side of the gate;
// - a stand's vendor behind its counter.
// Off shift, the place is the quieter for it. Inspecting one shows "Name · Zookeeper".
import { npcObserved } from '../systems/streamIn';
import { vacatePost } from '../systems/vacatePost';
import { PROFESSIONS } from '../../../shared/packs';
import type { ZooJob, ZooSpec } from '../../../shared/packs/zooTypes';
import type { ZooStaff } from '../../../shared/zoo/staff';
import { standOf, vendorSpot, type ZooStands } from '../../../shared/zoo/stands';
import type { Grounds } from '../../../shared/world/grounds';
import { setTask } from '../ai/tasks';
import type { Ped } from '../entities';
import { removePed } from '../factory';
import type { World } from '../world';

/** A zoo as its crew needs it. */
export interface CrewBook { k: number; g: Grounds; spec: ZooSpec; staff: ZooStaff; stands?: ZooStands }

interface Spot { x: number; y: number; angle: number; ped: number }
/** A post the book wants filled: its roster key, and where its holder stands. */
interface Head { key: string; at: () => Omit<Spot, 'ped'> }

const keyOf = (j: ZooJob, n: number) => `zoo/${j.id}/${n}`;
const standKey = (slot: number) => `zoo/stand/${slot}`;
const shiftsOf = (profession: string) => PROFESSIONS.find((p) => p.id === profession)?.shifts ?? [9];

export class ZooCrew {
  private spots = new Map<string, Spot>();

  constructor(private w: World) {}

  private lotOf(b: CrewBook): number { return this.w.city.services[b.g.place].lot; }

  /** The roster's posts made to match the book's head counts and stands: more hired, the rest let go. */
  sync(b: CrewBook): void {
    const roster = this.w.services, lot = this.lotOf(b);
    if (!roster) return;
    const keep = (key: string, profession: string | undefined, start: number) => {
      if (profession) { roster.addPost(lot, key, profession, [start * 60]); return; }
      const s = this.spots.get(lot + '/' + key), p = s?.ped ? this.w.peds.get(s.ped) : undefined;
      if (p && !p.dead) roster.release(p);
      roster.dropPost(lot, key);
      this.spots.delete(lot + '/' + key);
    };
    for (const j of b.spec.staff) {
      const shifts = shiftsOf(j.profession);
      for (let n = 0; n < j.most; n++) keep(keyOf(j, n), n < (b.staff[j.id] ?? 0) ? j.profession : undefined, shifts[n % shifts.length]);
    }
    (b.g.stalls ?? []).forEach((_, k) => {
      const sell = standOf(b.spec, b.stands?.[k])?.sell;
      keep(standKey(k), sell?.profession, sell ? shiftsOf(sell.profession)[0] : 0);
    });
  }

  /** Every post the book has filled, and where its holder stands. */
  private heads(b: CrewBook): Head[] {
    const out: Head[] = [];
    for (const j of b.spec.staff) for (let n = 0; n < (b.staff[j.id] ?? 0); n++) out.push({ key: keyOf(j, n), at: () => this.spotOf(b, j, n) });
    (b.g.stalls ?? []).forEach((slot, k) => {
      const s = standOf(b.spec, b.stands?.[k]);
      if (s?.sell) out.push({ key: standKey(k), at: () => vendorSpot(s, slot) });
    });
    return out;
  }

  /** Where post `n` of job `j` stands. */
  private spotOf(b: CrewBook, j: ZooJob, n: number): Omit<Spot, 'ped'> {
    const g = b.g, mx = (g.rect.x0 + g.rect.x1) / 2, my = (g.rect.y0 + g.rect.y1) / 2;
    const len = Math.hypot(mx - g.gate.x, my - g.gate.y) || 1, ux = (mx - g.gate.x) / len, uy = (my - g.gate.y) / len;
    const out = Math.atan2(-uy, -ux), y = g.yard, yx = (y.x0 + y.x1) / 2, yy = (y.y0 + y.y1) / 2;
    if (j.does === 'sell') return { x: g.office!.x + ux * 0.5, y: g.office!.y + uy * 0.5, angle: out };
    if (j.does === 'guard') {
      const side = n % 2 ? 1 : -1, along = 3.5 + Math.floor(n / 2) * 1.5;
      return { x: g.gate.x - uy * side * along + ux * 1.5, y: g.gate.y + ux * side * along + uy * 1.5, angle: out };
    }
    // Keepers and the vet about the yard, a step apart.
    const i = j.does === 'cure' ? 12 + n : n, wide = y.x1 - y.x0 >= y.y1 - y.y0, step = (i % 6) * 2.2 - 5.5, row = Math.floor(i / 6) * 2.5 - 2.5;
    return { x: yx + (wide ? step : row), y: yy + (wide ? row : step), angle: (i * 1.3) % (Math.PI * 2) };
  }

  /** Each second or so: whoever's on shift and has come in stands at their place; off shift, home. */
  update(books: CrewBook[]): void {
    const w = this.w, roster = w.services;
    if (!roster) return;
    for (const b of books) for (const h of this.heads(b)) {
      const lot = this.lotOf(b), post = roster.posts.get(lot + '/' + h.key);
      if (!post) continue;
      let s = this.spots.get(lot + '/' + h.key);
      if (!s) this.spots.set(lot + '/' + h.key, (s = { ...h.at(), ped: 0 }));
      const near = w.nearestPlayerDist2(s.x, s.y), p = s.ped ? w.peds.get(s.ped) : undefined;
      if (p && !p.dead && roster.current(post) !== p.resident && p.ai?.task === 'stand') { roster.release(p); s.ped = 0; continue; }
      if (p?.dead) { if (p.deadT < 120 && near <= 300 * 300) continue; vacatePost(w, p); s.ped = 0; }
      if (!p || !w.peds.has(s.ped)) s.ped = 0;
      if (p && !p.dead && near > 300 * 300 && !npcObserved(w, p.body.x, p.body.y)) { removePed(w, p); s.ped = 0; continue; }
      if (s.ped || near > 220 * 220) continue;
      const np = roster.take(post, s.x, s.y);
      if (!np) continue;
      np.ai!.post = { x: s.x, y: s.y, angle: s.angle };
      setTask(np, 'stand');
      s.ped = np.id;
    }
  }

  /** The job's people standing at their places now (alive, in the world). */
  atWork(b: CrewBook, does: ZooJob['does']): Ped[] {
    const out: Ped[] = [], lot = this.lotOf(b);
    for (const j of b.spec.staff) if (j.does === does) for (let n = 0; n < (b.staff[j.id] ?? 0); n++) {
      const s = this.spots.get(lot + '/' + keyOf(j, n)), p = s?.ped ? this.w.peds.get(s.ped) : undefined;
      if (p && !p.dead) out.push(p);
    }
    return out;
  }

  /** Whether post `key`'s holder is on shift and at the zoo now (in the world or not). */
  private on(b: CrewBook, key: string): boolean {
    const lot = this.lotOf(b), post = this.w.services?.posts.get(lot + '/' + key), r = post && this.w.services!.current(post);
    return !!r && !r.deceased && r.occupiedLot === lot;
  }

  /** How many of the job are on shift and at the zoo now. */
  onShift(b: CrewBook, does: ZooJob['does']): number {
    let n = 0;
    for (const j of b.spec.staff) if (j.does === does) for (let i = 0; i < (b.staff[j.id] ?? 0); i++) if (this.on(b, keyOf(j, i))) n++;
    return n;
  }

  /** Whether the stand in `slot` has its vendor on. */
  standOn(b: CrewBook, slot: number): boolean { return this.on(b, standKey(slot)); }
}
