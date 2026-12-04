// Where a pen's works go (docs/ZOO.md slice 2): the pool across its back (the layout's, where an
// exhibit was laid out with one; else the same band, 40% of its depth, worked out from the way it
// faces). Shared by the office's plan and the zoo drawn in the world.
import type { Rect } from '../math';
import type { Pen } from '../world/grounds';

export function poolOf(pen: Pen): Rect {
  if (pen.pool) return pen.pool;
  const r = pen.rect, fx = Math.round(Math.cos(pen.face)), fy = Math.round(Math.sin(pen.face)), i = 1.2;
  const d = (fx ? r.x1 - r.x0 : r.y1 - r.y0) * 0.4;
  // The back is the side away from the promenade (the pen faces it).
  if (fy > 0) return { x0: r.x0 + i, x1: r.x1 - i, y0: r.y0 + i, y1: r.y0 + i + d };
  if (fy < 0) return { x0: r.x0 + i, x1: r.x1 - i, y0: r.y1 - i - d, y1: r.y1 - i };
  if (fx > 0) return { x0: r.x0 + i, x1: r.x0 + i + d, y0: r.y0 + i, y1: r.y1 - i };
  return { x0: r.x1 - i - d, x1: r.x1 - i, y0: r.y0 + i, y1: r.y1 - i };
}
