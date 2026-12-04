// The pavement (street audit G1, raised): the strip SIDEWALK_W wide inside every block edge with a
// street beside it stands a kerb's height (13 cm) over the road. A kerb stone at the road's edge, a
// flat top across the whole pavement, and a short slope back down to the lot behind it. The kerb drops
// flush where people cross at a junction and across every driveway and gate, ramping down either
// side; corners where two kerbs meet are mitred. Worked out from the city alone (shared, pure), so the
// kerb's mesh (client render/kerbs.ts) and the height everything stands at (`pavementLift`, the
// client's groundAt) agree. Only a modern town's generated streets have one (not hills, not a
// hand-made map).
import { ZONES } from '../packs';
import type { CityMap } from './city';
import { type Block, type Lot, SIDEWALK_W } from './cityTypes';
import { insideApron, openings, type Apron } from './driveway';
import { WORLD } from './worldSpec';

/** The kerb's height over the road (m). */
export const KERB_H = 0.13;
/** The kerb face's lean back and the kerb stone's depth (the painted kerb, noParkingPaint KERB), and
 *  how far into the lot behind the pavement the ground takes to come back down (m). */
const BATTER = 0.02, STONE = 0.32, BACK = 0.35;
/** The pavement's cross-section: depths in from the road's edge, and the share of KERB_H at each. */
export const DEPTH = [0, BATTER, STONE, SIDEWALK_W, SIDEWALK_W + BACK];
export const RISE = [0, 1, 1, 1, 0];
/** A dropped kerb's ramp along the edge (m); sampling step along an edge (m); a junction's
 *  crossing, from its mouth (m). */
export const RAMP = 0.9;
const STEP = 1, CROSS0 = 0.2, CROSS1 = 2.8;

type R = { x0: number; y0: number; x1: number; y1: number };

/** One block edge: corner O, unit direction u along it, unit normal n into the block, its length,
 *  the stretches of it with a raised pavement, and whether a run reaching each end is mitred into the
 *  next edge's (both raised up to the corner) or ramps down to it. */
export interface PavementEdge {
  ox: number; oy: number; ux: number; uy: number; nx: number; ny: number; len: number;
  runs: [number, number][]; miter: [boolean, boolean];
}

/** Is there a raised pavement in this city at all. */
export const raisedPavements = (map: CityMap): boolean => WORLD.modern && !map.city.authored && !map.city.terrain;

/** A house's driveway: a strip 3.5 m wide from the house's front corner across the front yard and the
 *  pavement to the road (null: no house, or the lot doesn't face a street). */
export function yardDrive(lot: Lot): R | null {
  const b = lot.building?.rect, r = lot.rect, s = SIDEWALK_W;
  if (!b) return null;
  switch (lot.front) {
    case 0: return { x0: b.x0 + 0.5, x1: b.x0 + 4, y0: r.y0 - s, y1: b.y0 };
    case 2: return { x0: b.x0 + 0.5, x1: b.x0 + 4, y0: b.y1, y1: r.y1 + s };
    case 1: return { x0: b.x1, x1: r.x1 + s, y0: b.y0 + 0.5, y1: b.y0 + 4 };
    case 3: return { x0: r.x0 - s, x1: b.x0, y0: b.y0 + 0.5, y1: b.y0 + 4 };
    default: return null;
  }
}

const edgesOf = new WeakMap<Block, PavementEdge[]>();
const apronsOf = new WeakMap<CityMap, Apron[]>();

/** A block's four edges (y0, y1, x0, x1) and their raised stretches. */
export function pavementEdges(map: CityMap, b: Block): PavementEdge[] {
  let out = edgesOf.get(b);
  if (out) return out;
  const r = b.rect;
  const edge = (ox: number, oy: number, ux: number, uy: number, nx: number, ny: number, len: number): PavementEdge =>
    ({ ox, oy, ux, uy, nx, ny, len, runs: [], miter: [false, false] });
  out = [
    edge(r.x0, r.y0, 1, 0, 0, 1, r.x1 - r.x0),
    edge(r.x0, r.y1, 1, 0, 0, -1, r.x1 - r.x0),
    edge(r.x0, r.y0, 0, 1, 1, 0, r.y1 - r.y0),
    edge(r.x1, r.y0, 0, 1, -1, 0, r.y1 - r.y0),
  ];
  if (ZONES[b.zone].layout !== 'wild') {
    let aprons = apronsOf.get(map);
    if (!aprons) apronsOf.set(map, aprons = openings(map));
    const near = aprons.filter((a) => a.x > r.x0 - 20 && a.x < r.x1 + 20 && a.y > r.y0 - 20 && a.y < r.y1 + 20);
    // A house's driveway crosses the pavement to the road: the kerb drops there too.
    const drives: R[] = [];
    for (const li of b.lots) {
      const lot = map.city.lots[li];
      const d = lot.use === 'yard' ? yardDrive(lot) : null;
      if (d) drives.push(d);
    }
    for (const e of out) e.runs = runsOf(map, e, near, drives);
    // Corners: [edge, end] pairs that meet. A run is mitred into the next only if both reach it.
    const reaches = (e: PavementEdge, end: number) => (end === 0 ? e.runs[0]?.[0] === 0 : e.runs[e.runs.length - 1]?.[1] === e.len);
    const corners: [number, number, number, number][] = [[0, 0, 2, 0], [0, 1, 3, 0], [1, 0, 2, 1], [1, 1, 3, 1]];
    for (const [a, ea, c, ec] of corners) {
      const m = reaches(out[a], ea) && reaches(out[c], ec);
      out[a].miter[ea] = m; out[c].miter[ec] = m;
    }
  }
  edgesOf.set(b, out);
  return out;
}

/** Is there a kerb at `a` along the edge: a street outside, and no crossing or driveway here. */
function kerbAt(map: CityMap, e: PavementEdge, a: number, aprons: Apron[], drives: R[]): boolean {
  const x = e.ox + e.ux * a, y = e.oy + e.uy * a;
  if (!map.onRoad(x - e.nx * 0.6, y - e.ny * 0.6)) return false;
  const px = x + e.nx * 0.05, py = y + e.ny * 0.05;
  if (aprons.some((ap) => insideApron(ap, px, py))) return false;
  if (drives.some((d) => px > d.x0 - 0.2 && px < d.x1 + 0.2 && py > d.y0 - 0.2 && py < d.y1 + 0.2)) return false;
  const node = map.nearestNode(px, py), along = e.ux !== 0;
  const mouth = along ? Math.abs(px - node.x) - node.wv / 2 : Math.abs(py - node.y) - node.wh / 2;
  const off = along ? Math.abs(Math.abs(py - node.y) - node.wh / 2) : Math.abs(Math.abs(px - node.x) - node.wv / 2);
  return !(off < 0.6 && mouth > CROSS0 && mouth < CROSS1);
}

function runsOf(map: CityMap, e: PavementEdge, aprons: Apron[], drives: R[]): [number, number][] {
  const n = Math.max(1, Math.round(e.len / STEP));
  const at = (i: number) => (e.len * i) / n;
  const on = Array.from({ length: n + 1 }, (_, i) => kerbAt(map, e, at(i), aprons, drives));
  // Where it changes between two samples, to within a few centimetres.
  const edge = (lo: number, hi: number, loOn: boolean): number => {
    for (let k = 0; k < 5; k++) {
      const mid = (lo + hi) / 2;
      if (kerbAt(map, e, mid, aprons, drives) === loOn) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  };
  const runs: [number, number][] = [];
  let from = -1;
  for (let i = 0; i <= n; i++) {
    if (on[i] && from < 0) from = i === 0 ? 0 : edge(at(i - 1), at(i), false);
    if (!on[i] && from >= 0) { runs.push([from, edge(at(i - 1), at(i), true)]); from = -1; }
  }
  if (from >= 0) runs.push([from, e.len]);
  return runs.filter(([a, b]) => b - a > 0.3);
}

/** The share (0..1) of the kerb's height at `a` along a run [from, to] of edge e: full, or ramping
 *  down to a dropped kerb (or a corner it isn't mitred into). */
export function alongShare(e: PavementEdge, from: number, to: number, a: number): number {
  const m0 = from === 0 && e.miter[0], m1 = to === e.len && e.miter[1];
  return Math.max(0, Math.min(1, m0 ? 1 : (a - from) / RAMP, m1 ? 1 : (to - a) / RAMP));
}

/** The share (0..1) of the kerb's height at depth d in from the road's edge. */
export function acrossShare(d: number): number {
  if (d <= 0 || d >= DEPTH[DEPTH.length - 1]) return 0;
  for (let i = 1; i < DEPTH.length; i++) {
    if (d <= DEPTH[i]) return RISE[i - 1] + ((RISE[i] - RISE[i - 1]) * (d - DEPTH[i - 1])) / (DEPTH[i] - DEPTH[i - 1]);
  }
  return 0;
}

/** How high the pavement stands at (x, y) (m): KERB_H on it, 0 on the road, in between on a ramp. */
export function pavementLift(map: CityMap, x: number, y: number): number {
  if (!raisedPavements(map)) return 0;
  const b = map.blockAt(x, y);
  if (!b) return 0;
  let k = 0;
  for (const e of pavementEdges(map, b)) {
    const dx = x - e.ox, dy = y - e.oy;
    const d = dx * e.nx + dy * e.ny;
    if (d <= 0 || d >= DEPTH[DEPTH.length - 1]) continue;
    const a = dx * e.ux + dy * e.uy;
    for (const [from, to] of e.runs) {
      if (a < from || a > to) continue;
      k = Math.max(k, acrossShare(d) * alongShare(e, from, to, a));
      break;
    }
    if (k >= 1) break;
  }
  return k * KERB_H;
}
