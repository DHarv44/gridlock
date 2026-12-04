// An airport terminal's own wall pieces (render/wallDecor.ts anchors them first): the departure
// boards lit up, rows of flights on each face of a board's stand (amber flight numbers, white
// destinations, a status in green or amber under a blue header), and one hung over the bar's bottles.
import type { Rect } from '../../shared/math';
import type { Rng } from '../../shared/rng';
import type { Interior } from '../../shared/world/interiors';
import type { Face, WallBuilder } from './wallKit';
import type { Fits } from './wallDetails';

const PANEL = '#0b0d12', HEAD = '#1f3f8a', FLIGHT = '#f2b632', DEST = '#e8ecef', ON_TIME = '#3fcf6a', LATE = '#f28a2a';
/** Rows of flights a screen shows. */
const ROWS = 7;

/** One screen's face: a header, then rows of flights, between y0 and y1 on the face, s0..s1 along it. */
function screen(b: WallBuilder, f: Face, s0: number, s1: number, y0: number, y1: number, rng: Rng): void {
  const w = s1 - s0, rowH = (y1 - y0 - 0.12) / (ROWS + 1), o0 = 0.006, o1 = 0.01;
  b.slab(f, s0 + 0.03, s1 - 0.03, y1 - rowH, y1 - 0.03, o0, o1, HEAD, true);
  for (let k = 1; k <= ROWS; k++) {
    const top = y1 - rowH * k - 0.04, lo = top - rowH * 0.55;
    b.slab(f, s0 + w * 0.04, s0 + w * 0.2, lo, top, o0, o1, FLIGHT, true);
    b.slab(f, s0 + w * 0.25, s0 + w * rng.range(0.48, 0.68), lo, top, o0, o1, DEST, true);
    b.slab(f, s0 + w * 0.76, s0 + w * rng.range(0.88, 0.96), lo, top, o0, o1, rng.chance(0.8) ? ON_TIME : LATE, true);
  }
}

/** Both broad faces of a board on its stand (the props' rect, its screens the top `panel` m of `h`). */
function stand(b: WallBuilder, r: Rect, h: number, rng: Rng): void {
  const alongX = r.x1 - r.x0 >= r.y1 - r.y0, y0 = h - 0.9 + 0.05, y1 = h - 0.05;
  const [s0, s1] = alongX ? [r.x0, r.x1] : [r.y0, r.y1];
  const ax = alongX ? 'y' as const : 'x' as const;
  const faces: Face[] = alongX
    ? [{ ax, c: r.y0, lo: s0, hi: s1, n: -1 }, { ax, c: r.y1, lo: s0, hi: s1, n: 1 }]
    : [{ ax, c: r.x0, lo: s0, hi: s1, n: -1 }, { ax, c: r.x1, lo: s0, hi: s1, n: 1 }];
  for (const f of faces) screen(b, f, s0, s1, y0, y1, rng);
}

/** The terminal's boards: every one on a stand, and one on the wall behind the bar if there's room. */
export function terminalBoards(i: Interior, faces: Face[], b: WallBuilder, fits: Fits, take: (f: Face, s0: number, s1: number) => void, rng: Rng): void {
  for (const p of i.props) if (p.kind === 'departures') stand(b, p.rect, p.h, rng);
  // Over the bottles behind the bar: the wall the barman's back is to.
  let best: Face | undefined, bd = Infinity;
  for (const f of faces) {
    const e = ((f.ax === 'x' ? i.clerk.x : i.clerk.y) - f.c) * f.n, s = f.ax === 'x' ? i.clerk.y : i.clerk.x;
    if (e > 0 && e < bd && s > f.lo && s < f.hi) { bd = e; best = f; }
  }
  if (!best) return;
  const at = best.ax === 'x' ? i.clerk.y : i.clerk.x;
  for (const w of [2.6, 2.0]) {
    if (!fits(best, at - w / 2, at + w / 2, 2.4, 0.3)) continue;
    b.slab(best, at - w / 2, at + w / 2, 2.4, 3.3, 0, 0.05, PANEL);
    screen(b, best, at - w / 2, at + w / 2, 2.45, 3.25, rng);
    take(best, at - w / 2, at + w / 2);
    return;
  }
}
