// Bayhaven Public Works' depot (the Streets Division's yard, art/works.py) laid out on a lot, in the
// grounds' frame (world/grounds.ts frameOf: u along the street, v in from it). Across the back: the
// barn, its eight bays' doors facing the yard and the street, and in the far corner the salt dome, its
// hood open to the yard. In the yard, by the far side: the fuel island, long way in. Along the street:
// chain-link set back 3 m, open in the middle for a 10 m gate (the rolling gate stands slid back
// behind the fence), the brick sign out front beside it. Arithmetic only: server and clients agree.
// What claims a lot for it, its collision and its plows are the sim's (`solids`, `fences`, `bays`).
import { type Rect, rectH, rectW } from '../math';
import { Dir, type Lot } from './cityTypes';
import { frameOf } from './grounds';

/** The yard's size (m, along the street and in from it): the least a lot must give it. */
export const WORKS_L = 64, WORKS_D = 50;
/** The barn (art/works.py BARN_*): its length, depth, its doors' spacing and how many; the salt
 *  dome's radius (its ring wall) and its hood's reach out of it; the fence's setback and the gate. */
const BARN_L = 40, BARN_D = 18, BAY_W = 5, BAYS = 8, DOME_R = 9.3, HOOD = 11.5, HOOD_W = 6.3;
const EDGE = 1.2, FENCE_V = 3, GATE_W = 10, GATE_U = WORKS_L / 2, E = 0.3;
/** A plow parks this far in from its door, nose out. */
export const PARK_IN = 6;

/** A model stood on the yard (art/works.py, or the industrial kit's chain-link): its middle, which
 *  way its +X faces (world rad), and `s` stretching it along its Y. */
export interface WorksProp { id: string; x: number; y: number; angle: number; s?: number }
/** A spot on the yard: a bay's parking place (nose out to the yard), the pumps. */
export interface WorksSpot { x: number; y: number; angle: number }

export interface WorksYard {
  lot: number; rect: Rect;
  props: WorksProp[];
  /** Straight runs of chain-link from a to b, their outside that way (world rad). */
  fences: { a: { x: number; y: number }; b: { x: number; y: number }; face: number }[];
  /** What collides: the barn, the dome and its hood's walls, the fuel island, the sign (h: height). */
  solids: { rect: Rect; h: number }[];
  /** The barn's eight bays, left to right facing in: where a plow parks. */
  bays: WorksSpot[];
  /** Beside the pumps, heading in; the way in through the gate (on the fence line, heading in). */
  fuel: WorksSpot; gate: WorksSpot;
}

/** The street side, unless given: the long side, the south or east one (as grounds take theirs). */
const longSide = (lot: Lot): Dir => (rectW(lot.rect) >= rectH(lot.rect) ? Dir.S : Dir.E);
/** The lot's length along its `front` and its depth in from it. */
const dims = (lot: Lot, front: Dir) => (front === Dir.N || front === Dir.S ? [rectW(lot.rect), rectH(lot.rect)] : [rectH(lot.rect), rectW(lot.rect)]);

/** A lot with room for the depot along its `front`. */
export function worksYardFit(lot: Lot, front: Dir = longSide(lot)): boolean {
  const [long, short] = dims(lot, front);
  return long >= WORKS_L && short >= WORKS_D;
}

/** The depot on a lot, against its `front`. */
export function layoutWorksYard(lot: Lot, front: Dir = longSide(lot)): WorksYard {
  const [long] = dims(lot, front);
  const L = WORKS_L, D = WORKS_D, f = frameOf(lot.rect, front, (long - L) / 2);
  const out = f.ang(0, -1), inward = f.ang(0, 1), across = f.ang(1, 0);
  const y: WorksYard = { lot: lot.id, rect: f.at(0, L, 0, D), props: [], fences: [], solids: [], bays: [],
    fuel: { ...f.pt(L - 12.5, 13), angle: inward }, gate: { ...f.pt(GATE_U, FENCE_V), angle: inward } };
  const prop = (id: string, u: number, v: number, angle: number, s?: number) => y.props.push({ id, ...f.pt(u, v), angle, ...(s ? { s } : {}) });
  const solid = (u0: number, u1: number, v0: number, v1: number, h: number) => y.solids.push({ rect: f.at(u0, u1, v0, v1), h });
  const fence = (u0: number, v0: number, u1: number, v1: number, du: number, dv: number) => y.fences.push({ a: f.pt(u0, v0), b: f.pt(u1, v1), face: f.ang(du, dv) });

  // The barn across the back, the bays' parking places in it.
  const bu0 = EDGE, bv1 = D - EDGE, bv0 = bv1 - BARN_D;
  prop('works_barn', bu0 + BARN_L / 2, bv0 + BARN_D / 2, out);
  solid(bu0, bu0 + BARN_L, bv0, bv1, 8.6);
  for (let k = 0; k < BAYS; k++) y.bays.push({ ...f.pt(bu0 + BAY_W * (k + 0.5), bv0 + PARK_IN), angle: out });
  // The salt dome in the far back corner, its hood out toward the yard (its walls solid, not its mouth).
  const du = L - EDGE - DOME_R, dv = D - EDGE - DOME_R;
  prop('salt_dome', du, dv, out);
  solid(du - DOME_R, du + DOME_R, dv - DOME_R + 2, dv + DOME_R, 9);
  for (const s of [-1, 1]) solid(du + s * HOOD_W / 2 - 0.2, du + s * HOOD_W / 2 + 0.2, dv - HOOD, dv - DOME_R + 2, 6);
  // The fuel island in the yard, long way in from the gate.
  prop('fuel_island', L - 10, 13, across);
  solid(L - 10.7, L - 9.3, 8.6, 17.4, 1.2);
  // The street side: the fence set back, open for the gate; the gate slid back behind the fence on
  // the barn's side, the sign out front on the other.
  const g0 = GATE_U - GATE_W / 2, g1 = GATE_U + GATE_W / 2;
  fence(E, FENCE_V, g0, FENCE_V, 0, -1); fence(g1, FENCE_V, L - E, FENCE_V, 0, -1);
  fence(E, FENCE_V, E, D - E, -1, 0); fence(L - E, FENCE_V, L - E, D - E, 1, 0); fence(E, D - E, L - E, D - E, 0, 1);
  prop('works_gate', g0 - GATE_W / 2, FENCE_V + 0.35, out);
  prop('works_sign', g1 + 6, 1.4, out);
  solid(g1 + 3.3, g1 + 8.7, 1, 1.8, 2.4);
  return y;
}
