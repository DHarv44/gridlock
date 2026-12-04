// A flat strip laid on the ground from one point to another (a tire mark), cut where the ground
// under it changes height: across a curb or up a dropped curb's ramp (world/pavement.ts) each piece
// lies on its own stretch of road or sidewalk, none sunk under the curb's top or left hanging.
import { groundAt } from '../../shared/world/terrain';

/** How far apart the ground is looked at (m); and how much its height may vary (m) under a piece. */
const LOOK = 0.1, CUT = 0.005;

export interface GroundSpan { x0: number; y0: number; x1: number; y1: number; z: number }

/** The pieces of the strip from (x0, y0) to (x1, y1), each at the highest ground under it. A step
 *  up or down (the curb's face) is a short piece of its own at the top of it. */
export function groundSpans(x0: number, y0: number, x1: number, y1: number): GroundSpan[] {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / LOOK));
  const at = (t: number) => groundAt(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
  const out: GroundSpan[] = [];
  let from = 0, prev = at(0), lo = prev, hi = prev;
  for (let k = 1; k <= n; k++) {
    const g = at(k / n);
    if (k - 1 > from * n + 1e-9 && Math.max(hi, g) - Math.min(lo, g) > CUT) {
      // This step would tip the piece so far: close it, and start the next with this step.
      out.push(span(x0, y0, x1, y1, from, (k - 1) / n, hi));
      from = (k - 1) / n; lo = prev; hi = prev;
    }
    lo = Math.min(lo, g); hi = Math.max(hi, g); prev = g;
    // A piece that is only a step (more than CUT within one look) is cut off on its own.
    if (hi - lo > CUT && k < n) { out.push(span(x0, y0, x1, y1, from, k / n, hi)); from = k / n; lo = hi = g; }
  }
  if (from < 1) out.push(span(x0, y0, x1, y1, from, 1, hi));
  return out;
}

function span(x0: number, y0: number, x1: number, y1: number, a: number, b: number, z: number): GroundSpan {
  return { x0: x0 + (x1 - x0) * a, y0: y0 + (y1 - y0) * a, x1: x0 + (x1 - x0) * b, y1: y0 + (y1 - y0) * b, z };
}
