// A zoo's staff in the world (docs/ZOO.md slice 3): census residents, not made-up people. Each head
// the book counts (ZooSpec.staff, job by job) is a post on the city's roster (serviceRoster.ts
// addPost), held by a resident who takes up the job's profession (its dress, title and shift),
// walks in for their shift and home after it. Taking one on hires someone looking for work; letting
// one go leaves them out of work (dropPost). On shift and arrived, they stand at their place:
// - the ticket seller at the office window;
// - the keepers and the vet about the keepers' yard;
// - the guards either side of the gate.
// Off shift, the place is the quieter for it. Inspecting one shows "Name · Zookeeper".
import { PROFESSIONS } from '../../../shared/packs';
import type { ZooJob, ZooSpec } from '../../../shared/packs/zooTypes';
import type { ZooStaff } from '../../../shared/zoo/staff';
import type { Grounds } from '../../../shared/world/grounds';
import { setTask } from '../ai/tasks';
import type { Ped } from '../entities';
import { removePed } from '../factory';
import type { World } from '../world';

/** A zoo as its crew needs it. */
export interface CrewBook { k: number; g: Grounds; spec: ZooSpec; staff: ZooStaff }

interface Spot { x: number; y: number; angle: number; ped: number }

const keyOf = (j: ZooJob, n: number) => `zoo/${j.id}/${n}`;

export class ZooCrew {
  private spots = new Map<string, Spot>();

  constructor(private w: World) {}

  private lotOf(b: CrewBook): number { return this.w.city.services[b.g.place].lot; }

  /** The roster's posts made to match the book's head counts: more hired, the rest let go. */
  sync(b: CrewBook): void {
    const roster = this.w.services, lot = this.lotOf(b);
    if (!roster) return;
    for (const j of b.spec.staff) {
      const shifts = PROFESSIONS.find((p) => p.id === j.profession)?.shifts ?? [9];
      for (let n = 0; n < j.most; n++) {
        const key = keyOf(j, n);
        if (n < (b.staff[j.id] ?? 0)) { roster.addPost(lot, key, j.profession, [shifts[n % shifts.length] * 60]); continue; }
        const s = this.spots.get(lot + '/' + key), p = s?.ped ? this.w.peds.get(s.ped) : undefined;
        if (p && !p.dead) roster.release(p);
        roster.dropPost(lot, key);
        this.spots.delete(lot + '/' + key);
      }
    }
  }

  /** Where post `n` of job `j` stands. */
  private spotOf(b: CrewBook, j: ZooJob, n: number): Spot {
    const g = b.g, mx = (g.rect.x0 + g.rect.x1) / 2, my = (g.rect.y0 + g.rect.y1) / 2;
    const len = Math.hypot(mx - g.gate.x, my - g.gate.y) || 1, ux = (mx - g.gate.x) / len, uy = (my - g.gate.y) / len;
    const out = Math.atan2(-uy, -ux), y = g.yard, yx = (y.x0 + y.x1) / 2, yy = (y.y0 + y.y1) / 2;
    const spot = (x: number, yv: number, angle: number): Spot => ({ x, y: yv, angle, ped: 0 });
    if (j.does === 'sell') return spot(g.office!.x + ux * 0.5, g.office!.y + uy * 0.5, out);
    if (j.does === 'guard') {
      const side = n % 2 ? 1 : -1, along = 3.5 + Math.floor(n / 2) * 1.5;
      return spot(g.gate.x - uy * side * along + ux * 1.5, g.gate.y + ux * side * along + uy * 1.5, out);
    }
    // Keepers and the vet about the yard, a step apart.
    const i = j.does === 'cure' ? 12 + n : n, wide = y.x1 - y.x0 >= y.y1 - y.y0, step = (i % 6) * 2.2 - 5.5, row = Math.floor(i / 6) * 2.5 - 2.5;
    return spot(yx + (wide ? step : row), yy + (wide ? row : step), (i * 1.3) % (Math.PI * 2));
  }

  /** Each second or so: whoever's on shift and has come in stands at their place; off shift, home. */
  update(books: CrewBook[]): void {
    const w = this.w, roster = w.services;
    if (!roster) return;
    for (const b of books) for (const j of b.spec.staff) for (let n = 0; n < (b.staff[j.id] ?? 0); n++) {
      const lot = this.lotOf(b), key = keyOf(j, n), post = roster.posts.get(lot + '/' + key);
      if (!post) continue;
      let s = this.spots.get(lot + '/' + key);
      if (!s) this.spots.set(lot + '/' + key, (s = this.spotOf(b, j, n)));
      const near = w.nearestPlayerDist2(s.x, s.y), p = s.ped ? w.peds.get(s.ped) : undefined;
      if (p && !p.dead && roster.current(post) !== p.resident && p.ai?.task === 'stand') { roster.release(p); s.ped = 0; continue; }
      if (p?.dead) { if (p.deadT < 120 && near <= 300 * 300) continue; removePed(w, p); s.ped = 0; }
      if (!p || !w.peds.has(s.ped)) s.ped = 0;
      if (p && !p.dead && near > 300 * 300) { removePed(w, p); s.ped = 0; continue; }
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

  /** How many of the job are on shift and at the zoo now (in the world or not). */
  onShift(b: CrewBook, does: ZooJob['does']): number {
    const roster = this.w.services, lot = this.lotOf(b);
    let n = 0;
    if (roster) for (const j of b.spec.staff) if (j.does === does) for (let i = 0; i < (b.staff[j.id] ?? 0); i++) {
      const post = roster.posts.get(lot + '/' + keyOf(j, i)), r = post && roster.current(post);
      if (r && !r.deceased && r.occupiedLot === lot) n++;
    }
    return n;
  }
}
