// The parks' skating rinks (packs RINK), laid out from a park lot alone (no randomness, no trig), so
// server and clients agree: in one quarter of a park big enough for it (lot id picks which), its far
// side and end against the park's edge, clear of the cross paths, their benches and the plaza. The
// end toward the park's middle has the gate, the hut renting and selling skates beside it, and the
// lace-up bench. Boards are solid (the gate open); the surface is ice in the rink's ice months and a
// roller court the rest of the year (render/rinkView.ts draws it; server systems/rinks.ts runs it).
import { RINK } from '../packs';
import type { Rect } from '../math';
import type { City, Lot, Obstacle } from './cityTypes';
import type { Obb2 } from './mapTypes';
import { WORLD } from './worldSpec';

/** The boards' half thickness and the hut's depth and width (m), as the models are built
 *  (art/rink_pieces.py); the gap from the boards to the hut, and room kept to the park's edge and
 *  to its cross paths (their benches and lamps) and plaza. */
const T = 0.05, HUT_D = 3, HUT_W = 4, HUT_GAP = 2, EDGE = 4, PATHS = 5.5;
/** The cross paths' half width (world/parkLayout.ts PATH_HALF). */
const PATH = 2;
/** Boards stand this tall (the cap rail's top). */
export const BOARD_H = 1.07;

export interface Spot { x: number; y: number; angle: number }
/** A rink: its middle, its long way (`ux`, `uy`: one of the four axis directions, away from the
 *  park's middle) and that as an angle; the hut (its window facing the rink), where you stand at
 *  its window, the bench, and the gate's opening. */
export interface Rink {
  id: number; lot: number; x: number; y: number; ux: number; uy: number; angle: number;
  hut: Spot; window: { x: number; y: number }; bench: Spot; gate: { x: number; y: number };
}

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const ANGLE = (ux: number, uy: number) => (ux > 0 ? 0 : ux < 0 ? Math.PI : uy > 0 ? Math.PI / 2 : -Math.PI / 2);

/** The rink's own frame (x its long way from the gate end, y across) to the world's. */
export function toWorld(r: Pick<Rink, 'x' | 'y' | 'ux' | 'uy'>, lx: number, ly: number): { x: number; y: number } {
  return { x: r.x + r.ux * lx - r.uy * ly, y: r.y + r.uy * lx + r.ux * ly };
}

/** The world's to the rink's own frame. */
export function toRink(r: Pick<Rink, 'x' | 'y' | 'ux' | 'uy'>, x: number, y: number): { x: number; y: number } {
  const dx = x - r.x, dy = y - r.y;
  return { x: dx * r.ux + dy * r.uy, y: -dx * r.uy + dy * r.ux };
}

/** Where a park lot's rink goes, if it has room for one (id still to be given). */
function place(lot: Lot): Omit<Rink, 'id'> | null {
  const L = RINK.length, W = RINK.width;
  const r = lot.rect, w = r.x1 - r.x0, h = r.y1 - r.y0, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  // Its long way along the park's longer quarter; which quarter by the lot's id.
  const alongX = w >= h, sx = lot.id % 2 ? -1 : 1, sy = (lot.id >> 1) % 2 ? -1 : 1;
  const [half, across, sA, sB] = alongX ? [w / 2, h / 2, sx, sy] : [h / 2, w / 2, sy, sx];
  // Along: the far end against the park's edge; the hut beyond the near end, clear of the paths.
  const far = half - EDGE, mid = far - L / 2 - T, hutIn = mid - L / 2 - T - HUT_GAP - HUT_D;
  // Across: the far side against the edge, the near side clear of the paths.
  const side = across - EDGE - W / 2 - T, inner = side - W / 2 - T;
  if (hutIn < PATH + PATHS || inner < PATH + PATHS) return null;
  // Clear of the plaza's ring of benches, lamps and planters (parkLayout.ts park()).
  const plaza = clamp(Math.min(w, h) * 0.12, 4, 18) + 4.5;
  if (hutIn * hutIn + inner * inner < plaza * plaza) return null;
  const ux = alongX ? sA : 0, uy = alongX ? 0 : sA;
  const c = alongX ? { x: cx + sA * mid, y: cy + sB * side } : { x: cx + sB * side, y: cy + sA * mid };
  const f = { x: c.x, y: c.y, ux, uy }, angle = ANGLE(ux, uy);
  const at = (lx: number, ly: number, a = 0): Spot => ({ ...toWorld(f, lx, ly), angle: angle + a });
  const hutX = -(L / 2 + T + HUT_GAP + HUT_D / 2);
  return {
    lot: lot.id, ...c, ux, uy, angle,
    // The hut off to one side of the gate, its window toward the rink; you stand out in front of it.
    hut: at(hutX, W / 4), window: toWorld(f, hutX + HUT_D / 2 + 0.8, W / 4),
    bench: at(-(L / 2 + T + 0.9), -W / 4 - 1), gate: toWorld(f, -L / 2, -1),
  };
}

const placed = new WeakMap<Lot, Omit<Rink, 'id'> | null>();

/** A park lot's rink (no id), or null: none there. */
export function rinkOf(lot: Lot): Omit<Rink, 'id'> | null {
  if (placed.has(lot)) return placed.get(lot)!;
  const p = RINK.on && WORLD.modern && lot.use === 'park' && lot.square === undefined ? place(lot) : null;
  placed.set(lot, p);
  return p;
}

const inside = (r: Rect, x: number, y: number, m: number) => x > r.x0 - m && x < r.x1 + m && y > r.y0 - m && y < r.y1 + m;
const all = new WeakMap<City, Rink[]>();

/** Every rink in the city, in lot order, none in a park a zoo's taken. */
export function rinks(city: City): Rink[] {
  const have = all.get(city);
  if (have) return have;
  const zoos = (city.grounds ?? []).map((g) => g.rect), out: Rink[] = [];
  for (const lot of city.lots) {
    const p = rinkOf(lot);
    if (p && !zoos.some((z) => inside(z, p.x, p.y, RINK.length / 2))) out.push({ id: out.length, ...p });
  }
  all.set(city, out);
  return out;
}

/** On the surface: inside the boards, `inset` m in from them (rounded corners and all). */
export function onRink(r: Rink, x: number, y: number, inset = 0): boolean {
  const p = toRink(r, x, y), hx = RINK.length / 2 - T - inset, hy = RINK.width / 2 - T - inset;
  const ax = Math.abs(p.x), ay = Math.abs(p.y);
  if (ax > hx || ay > hy) return false;
  const cx = RINK.length / 2 - RINK.corner, cy = RINK.width / 2 - RINK.corner, rr = RINK.corner - T - inset;
  return ax <= cx || ay <= cy || (ax - cx) * (ax - cx) + (ay - cy) * (ay - cy) <= rr * rr;
}

/** The rink you're on (its surface), if any. */
export function rinkAt(city: City, x: number, y: number, inset = 0): Rink | null {
  for (const r of rinks(city)) if (onRink(r, x, y, inset)) return r;
  return null;
}

/** Whether a tree may grow here: not on a rink, its hut and bench, nor right against them. */
export function rinkClear(lot: Lot, x: number, y: number): boolean {
  const r = rinkOf(lot);
  if (!r) return true;
  const p = toRink(r, x, y);
  return p.x < -(RINK.length / 2 + T + HUT_GAP + HUT_D + 3) || p.x > RINK.length / 2 + 3 || Math.abs(p.y) > RINK.width / 2 + 3;
}

/** A quarter of a circle radius 1 in three chords, as points (a corner's boards round it). */
const ARC = [[1, 0], [0.8660254037844387, 0.5], [0.5, 0.8660254037844387], [0, 1]];

/** The boards and the hut, solid (call once the zoos are laid out); the gate's opening isn't. */
export function rinkObstacles(lots: Lot[], zoos: Rect[], out: Obstacle[]): void {
  const L = RINK.length, W = RINK.width, R = RINK.corner;
  for (const lot of lots) {
    const r = rinkOf(lot);
    if (!r || zoos.some((z) => inside(z, r.x, r.y, L / 2))) continue;
    const box = (x0: number, y0: number, x1: number, y1: number, h = BOARD_H) => {
      const a = toWorld(r, x0, y0), b = toWorld(r, x1, y1);
      out.push({ rect: { x0: Math.min(a.x, b.x), y0: Math.min(a.y, b.y), x1: Math.max(a.x, b.x), y1: Math.max(a.y, b.y) }, h, color: '#e8e8e8', kind: 'rink' });
    };
    const sy = W / 2 - R;
    box(-L / 2 - T, -sy, -L / 2 + T, -1.5); box(-L / 2 - T, -0.5, -L / 2 + T, sy); // the gate end
    box(L / 2 - T, -sy, L / 2 + T, sy);
    box(-(L / 2 - R), -W / 2 - T, L / 2 - R, -W / 2 + T); box(-(L / 2 - R), W / 2 - T, L / 2 - R, W / 2 + T);
    for (const [kx, ky] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const ox = kx * (L / 2 - R), oy = ky * sy;
      for (let k = 0; k < 3; k++) {
        const a = toWorld(r, ox + kx * R * ARC[k][0], oy + ky * R * ARC[k][1]), b = toWorld(r, ox + kx * R * ARC[k + 1][0], oy + ky * R * ARC[k + 1][1]);
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.sqrt(dx * dx + dy * dy);
        const obb: Obb2 = { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, ux: dx / len, uy: dy / len, hl: len / 2 + 0.05, hw: T };
        const ex = Math.abs(obb.ux) * obb.hl + Math.abs(obb.uy) * T, ey = Math.abs(obb.uy) * obb.hl + Math.abs(obb.ux) * T;
        out.push({ rect: { x0: obb.cx - ex, y0: obb.cy - ey, x1: obb.cx + ex, y1: obb.cy + ey }, h: BOARD_H, color: '#e8e8e8', kind: 'rink', obb });
      }
    }
    const hx = -(L / 2 + T + HUT_GAP + HUT_D / 2);
    box(hx - HUT_D / 2, W / 4 - HUT_W / 2, hx + HUT_D / 2, W / 4 + HUT_W / 2, 3.1);
  }
}
