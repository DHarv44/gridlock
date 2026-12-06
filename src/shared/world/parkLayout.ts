// Park furniture, laid out from a park or plaza lot alone (no randomness), so the server seats you on
// the bench the client draws: a fountain in the middle of a park's round plaza with benches round it
// facing the water, benches down the cross paths set back off the paving and facing it (never
// straight across from each other), a lamp across the path from each, a trash can by each, planters round
// the plaza. A plaza gets a small fountain and its ring of benches, or benches along its sides. A
// zoo's own benches and lamps come with its grounds (world/grounds.ts `pieces`). Modern eras only.
import type { Rect } from '../math';
import type { City, Lot, Obstacle, Tree } from './cityTypes';
import { rinkClear } from './rinks';
import { squarePlan } from './squareLayout';
import type { Stall } from './stalls';
import { WORLD } from './worldSpec';

export type ParkKind = 'bench' | 'lamp' | 'bin' | 'planter' | 'fountain' | 'memorial' | 'statue' | 'bandstand' | 'clock';
/** One piece: its center, the way its front faces (rad, world x/y: a bench's sitters look that way),
 *  and a fountain's or planter's radius (m). */
export interface ParkPiece { kind: ParkKind; x: number; y: number; angle: number; r?: number }
/** A walk's center line and half width (m): a town square's (world/squareLayout.ts). */
export interface Walk { x0: number; y0: number; x1: number; y1: number; half: number }
/** A park's round plaza and the fountain in it (center, radius m), and everything placed. A town
 *  square's (world/squareLayout.ts) has its walks and round plazas to paint, what's solid (center,
 *  half side, height m) and its old trees instead. */
export interface ParkPlan {
  plaza?: { x: number; y: number; r: number }; fountain?: { x: number; y: number; r: number }; pieces: ParkPiece[];
  walks?: Walk[]; rounds?: { x: number; y: number; r: number }[]; solids?: { x: number; y: number; s: number; h: number }[]; trees?: Tree[];
  /** A square's market stalls (world/stalls.ts), up only on its market days (world/market.ts). */
  stalls?: Stall[];
}

/** The cross paths' half width (m), as painted (render/lotPaint.ts). */
export const PATH_HALF = 2;
/** A bench's length and depth (m, art/park.py `bench`): two people to a bench. */
export const BENCH_L = 1.8, BENCH_D = 0.62;
/** Benches down a path: one every this far (m), alternating sides. */
const EVERY = 16;
/** A bench's middle, out from the path's edge (m): a strip of grass between, its back to the lawn. */
const SET_BACK = PATH_HALF + 0.95;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const toward = (x: number, y: number, tx: number, ty: number) => Math.atan2(ty - y, tx - x);

function park(lot: Lot): ParkPlan {
  const r = lot.rect, w = r.x1 - r.x0, h = r.y1 - r.y0, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2, m = Math.min(w, h);
  const pr = clamp(m * 0.12, 4, 18), fr = Math.min(clamp(m * 0.07, 1.8, 7), pr - 2.5);
  const out: ParkPiece[] = [{ kind: 'fountain', x: cx, y: cy, angle: 0, r: fr }];
  // Down each arm of the cross: a bench every EVERY m, sides alternating; the trash can at its end; the
  // lamp across the path from it.
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const len = (dx ? w : h) / 2 - 2.5, px = -dy, py = dx;
    for (let t = pr + 5, k = 0; t <= len - 1.5; t += EVERY / 2, k++) {
      const side = k % 2 ? -1 : 1;
      const at = (along: number, out: number) => ({ x: cx + dx * along + px * out * side, y: cy + dy * along + py * out * side });
      const b = at(t, SET_BACK), bin = at(t + BENCH_L / 2 + 0.55, PATH_HALF + 0.6), lamp = at(t, -(PATH_HALF + 0.55));
      out.push({ kind: 'bench', ...b, angle: Math.atan2(-py * side, -px * side) });
      if (k % 2 === 0) out.push({ kind: 'bin', ...bin, angle: 0 });
      else out.push({ kind: 'lamp', ...lamp, angle: Math.atan2(py * side, px * side) });
    }
  }
  // Round the plaza: a bench or two on each diagonal facing the fountain, a lamp and a planter behind.
  if (pr >= 6) {
    const n = pr >= 11 ? 2 : 1, br = pr - 1.1;
    for (let q = 0; q < 4; q++) {
      const a = Math.PI / 4 + (q * Math.PI) / 2;
      for (let k = 0; k < n; k++) {
        const off = n === 1 ? 0 : (k ? 1 : -1) * (BENCH_L * 0.75) / br;
        const x = cx + Math.cos(a + off) * br, y = cy + Math.sin(a + off) * br;
        out.push({ kind: 'bench', x, y, angle: toward(x, y, cx, cy) });
      }
      out.push({ kind: 'lamp', x: cx + Math.cos(a) * (pr + 0.6), y: cy + Math.sin(a) * (pr + 0.6), angle: a + Math.PI });
      out.push({ kind: 'planter', x: cx + Math.cos(a) * (pr + 2.6), y: cy + Math.sin(a) * (pr + 2.6), angle: a, r: 1.1 });
    }
  }
  return { plaza: { x: cx, y: cy, r: pr }, fountain: { x: cx, y: cy, r: fr }, pieces: out };
}

function plaza(lot: Lot): ParkPlan {
  const r = lot.rect, w = r.x1 - r.x0, h = r.y1 - r.y0, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2, m = Math.min(w, h);
  if (m < 7) return { pieces: [] };
  if (m >= 11 && lot.id % 2 === 0) {
    const fr = clamp(m * 0.14, 1.6, 3.2), br = fr + 2.4, out: ParkPiece[] = [{ kind: 'fountain', x: cx, y: cy, angle: 0, r: fr }];
    for (let q = 0; q < 4; q++) {
      const a = Math.PI / 4 + (q * Math.PI) / 2, x = cx + Math.cos(a) * br, y = cy + Math.sin(a) * br;
      out.push({ kind: 'bench', x, y, angle: toward(x, y, cx, cy) });
      if (q % 2 === 0) out.push({ kind: 'bin', x: cx + Math.cos(a + 0.55) * br, y: cy + Math.sin(a + 0.55) * br, angle: 0 });
    }
    return { fountain: { x: cx, y: cy, r: fr }, pieces: out };
  }
  // Benches along the two long sides, facing in across the square.
  const out: ParkPiece[] = [], along = w >= h, len = along ? w : h, n = clamp(Math.floor(len / 7), 1, 3);
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
    const t = (k + 0.5) / n - 0.5, inset = (along ? h : w) / 2 - 1;
    const x = along ? cx + t * len : cx + s * inset, y = along ? cy + s * inset : cy + t * len;
    out.push({ kind: 'bench', x, y, angle: toward(x, y, along ? x : cx, along ? cy : y) });
  }
  out.push({ kind: 'bin', x: cx + (along ? len / 2 - 1.2 : (w / 2 - 1)), y: cy + (along ? h / 2 - 1 : len / 2 - 1.2), angle: 0 });
  return { pieces: out };
}

const plans = new WeakMap<Lot, ParkPlan | null>();

/** A park or plaza lot's furniture (null: any other lot, or an older era). */
export function parkPlan(lot: Lot): ParkPlan | null {
  if (plans.has(lot)) return plans.get(lot)!;
  const p = !WORLD.modern ? null : lot.square !== undefined ? squarePlan(lot) : lot.use === 'park' ? park(lot) : lot.use === 'plaza' ? plaza(lot) : null;
  plans.set(lot, p);
  return p;
}

const inside = (r: Rect, x: number, y: number, m: number) => x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m;

/** Whether a tree may grow here in a park: off the paths, the plaza and the benches beside them. */
export function parkClear(lot: Lot, x: number, y: number): boolean {
  const p = parkPlan(lot);
  if (!p) return true;
  if (!rinkClear(lot, x, y)) return false; // its skating rink (world/rinks.ts)
  if (p.pieces.some((q) => Math.hypot(q.x - x, q.y - y) < (q.r ?? 1) + 2)) return false;
  if (!p.plaza) return true;
  const { x: cx, y: cy, r } = p.plaza;
  return Math.abs(x - cx) > SET_BACK + 2 && Math.abs(y - cy) > SET_BACK + 2 && Math.hypot(x - cx, y - cy) > r + 4.5;
}

const all = new WeakMap<City, ParkPiece[]>();

/** Every park piece in the city (parks, plazas and the zoo's own), none where a zoo's fenced a park off. */
export function parkPieces(city: City): ParkPiece[] {
  const have = all.get(city);
  if (have) return have;
  const zoos = (city.grounds ?? []).map((g) => g.rect);
  const out: ParkPiece[] = [];
  for (const lot of city.lots) {
    for (const p of parkPlan(lot)?.pieces ?? []) if (!zoos.some((z) => inside(z, p.x, p.y, 1.5 + (p.r ?? 0)))) out.push(p);
  }
  for (const g of city.grounds ?? []) out.push(...(g.pieces ?? []));
  all.set(city, out);
  return out;
}

/** Fountains are solid: a box a little inside the basin's rim; and a town square's monument,
 *  fountains, bandstand and clock (call once the zoos are laid out). */
export function fountainObstacles(lots: Lot[], zoos: Rect[], out: Obstacle[]): void {
  for (const lot of lots) {
    for (const { x, y, s, h } of parkPlan(lot)?.solids ?? []) {
      out.push({ rect: { x0: x - s, y0: y - s, x1: x + s, y1: y + s }, h, color: '#b8b4aa', kind: 'fountain' });
    }
    const f = parkPlan(lot)?.fountain;
    if (!f || zoos.some((z) => inside(z, f.x, f.y, f.r + 1))) continue;
    const s = f.r * 0.82;
    out.push({ rect: { x0: f.x - s, y0: f.y - s, x1: f.x + s, y1: f.y + s }, h: 0.6, color: '#b8b4aa', kind: 'fountain' });
  }
}
