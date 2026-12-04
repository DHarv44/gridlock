// A building's front door on its street side: the middle of that wall, where a lot's `door`
// (world/placegen.ts) puts the step outside it. The server walks people to it (deliveries, couriers,
// homes); the client paints the path up to it and its step and doormat (render/lotPaint.ts), so the
// door you see is the one the game means.
import type { Rect } from '../math';
import { DIR_VEC, type Lot } from './cityTypes';

type Point = { x: number; y: number };

/** The step outside the front door (0.9 m out from the wall): where you stand at it. */
export function frontStep(lot: Lot): Point {
  const b = lot.building!.rect, [dx, dy] = DIR_VEC[(lot.front < 0 ? 2 : lot.front) as 0 | 1 | 2 | 3];
  return {
    x: (dx > 0 ? b.x1 : dx < 0 ? b.x0 : (b.x0 + b.x1) / 2) + dx * 0.9,
    y: (dy > 0 ? b.y1 : dy < 0 ? b.y0 : (b.y0 + b.y1) / 2) + dy * 0.9,
  };
}

/** A strip `w` wide from the wall out to `out` meters, centered on the door (world rect). */
function strip(lot: Lot, w: number, from: number, out: number): Rect {
  const b = lot.building!.rect, s = frontStep(lot), h = w / 2;
  switch (lot.front) {
    case 0: return { x0: s.x - h, x1: s.x + h, y0: b.y0 - out, y1: b.y0 - from };
    case 1: return { x0: b.x1 + from, x1: b.x1 + out, y0: s.y - h, y1: s.y + h };
    case 3: return { x0: b.x0 - out, x1: b.x0 - from, y0: s.y - h, y1: s.y + h };
    default: return { x0: s.x - h, x1: s.x + h, y0: b.y1 + from, y1: b.y1 + out };
  }
}

/** What's painted at a house's front: the path from the lot's street edge up to the door, the step
 *  at the door, and the doormat on it. */
export function frontPath(lot: Lot): { path: Rect; step: Rect; mat: Rect } {
  const b = lot.building!.rect, r = lot.rect;
  const depth = lot.front === 0 ? b.y0 - r.y0 : lot.front === 1 ? r.x1 - b.x1 : lot.front === 3 ? b.x0 - r.x0 : r.y1 - b.y1;
  return { path: strip(lot, 1.3, 0, Math.max(0, depth)), step: strip(lot, 1.9, 0, 1.5), mat: strip(lot, 1.1, 0.25, 1.0) };
}
