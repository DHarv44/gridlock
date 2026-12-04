// A block's lots laid out along its streets (world/lotgen.ts), so every lot has a street to front
// and a door on it: two rows back to back along the block's long axis, meeting on a line between
// 40% and 60% of the way across, each cut along its street into widths of `min`..`max` (the end
// lots reach the short sides' streets too: corner lots). A block with a corridor (world/corridors.ts)
// behind one long side has one row the full depth, facing the street; with corridors behind both,
// its rows face the short ends instead. Shared: arithmetic and Rng only.
import { type Rect, rectH, rectW } from '../math';
import type { Rng } from '../rng';
import { Dir } from './cityTypes';

export function frontageLots(area: Rect, backs: ReadonlySet<Dir>, min: number, max: number, rng: Rng): Rect[] {
  const fronts = (alongX: boolean): [Dir, Dir] => (alongX ? [Dir.N, Dir.S] : [Dir.W, Dir.E]);
  // Rows run along x (facing north and south) when the block's long that way.
  let alongX = rectW(area) >= rectH(area);
  if (fronts(alongX).every((d) => backs.has(d))) alongX = !alongX;
  const [f0, f1] = fronts(alongX), b0 = backs.has(f0), b1 = backs.has(f1);
  if (b0 && b1) return [area];
  const lo = alongX ? area.y0 : area.x0, hi = alongX ? area.y1 : area.x1, depth = hi - lo;
  const rows: [number, number][] = [];
  if (b0 || b1 || depth < min * 2) rows.push([lo, hi]);
  else {
    const m = lo + depth * rng.range(0.4, 0.6);
    rows.push([lo, m], [m, hi]);
  }
  const s0 = alongX ? area.x0 : area.y0, len = alongX ? rectW(area) : rectH(area);
  const out: Rect[] = [];
  for (const [d0, d1] of rows) {
    const cuts: [number, number][] = [];
    widths(s0, s0 + len, min, max, rng, cuts);
    for (const [a0, a1] of cuts) out.push(alongX ? { x0: a0, x1: a1, y0: d0, y1: d1 } : { x0: d0, x1: d1, y0: a0, y1: a1 });
  }
  return out;
}

/** A row's frontage cut into lots: halved (38-62%) until each is no wider than the middle of
 *  `min`..`max` (a street of narrow fronts, as many buildings as the block held before it was laid
 *  out along its streets), none under `min`. */
function widths(a0: number, a1: number, min: number, max: number, rng: Rng, out: [number, number][]): void {
  const len = a1 - a0;
  if (len <= (min + max) / 2 || len < min * 2) { out.push([a0, a1]); return; }
  const t = Math.min(Math.max(rng.range(0.38, 0.62), min / len), 1 - min / len);
  widths(a0, a0 + len * t, min, max, rng, out);
  widths(a0 + len * t, a1, min, max, rng, out);
}
