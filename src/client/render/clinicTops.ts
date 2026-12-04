// A hospital bed as it's made up (render/fixtureTops.ts calls in): white sheets with a pale blanket
// over the foot, the head section raised with its pillow, steel side rails, and beside the head a
// patient monitor on its pole and a drip stand. Looks only.
import type { Rect } from '../../shared/math';
import type { Prop } from '../../shared/world/interiors';
import { type Add, frameOf } from './fixtureFrame';

const RAIL = '#9aa0a6', SHEET = '#f2f4f3';

export function wardBed(room: Rect, p: Prop, add: Add): void {
  const f = frameOf(p, room), top = p.h;
  // The head is the end against a wall.
  const a = f.at(0, 0.01, 0, f.D), b = f.at(f.L - 0.01, f.L, 0, f.D);
  const edge = (r: Rect) => Math.min(r.x0 - room.x0, room.x1 - r.x1, r.y0 - room.y0, room.y1 - r.y1);
  const head0 = edge(a) <= edge(b);
  const u = (u0: number, u1: number): [number, number] => (head0 ? [u0, u1] : [f.L - u1, f.L - u0]);
  add(f.at(...u(0.05, f.L - 0.05), 0.06, f.D - 0.06), top, 0.06, SHEET);
  add(f.at(...u(0.08, 0.7), 0.1, f.D - 0.1), top + 0.06, 0.14, SHEET); // the raised head section
  add(f.at(...u(0.14, 0.5), 0.2, f.D - 0.2), top + 0.2, 0.08, '#ffffff'); // pillow
  add(f.at(...u(f.L * 0.55, f.L - 0.08), 0.04, f.D - 0.04), top + 0.06, 0.04, '#a9c6d8'); // blanket
  for (const v of [0, f.D - 0.04]) add(f.at(...u(0.25, f.L * 0.6), v, v + 0.04), top + 0.06, 0.22, RAIL);
  add(f.at(...u(0, 0.06), 0, f.D), 0, top + 0.35, '#c9ced2'); // headboard
  // Beside the head: the monitor on its pole on one side, the drip stand on the other.
  add(f.at(...u(0.2, 0.26), -0.3, -0.24), 0, 1.45, RAIL);
  add(f.at(...u(0.08, 0.4), -0.36, -0.2), 1.3, 0.26, '#1c1e21');
  add(f.at(...u(0.12, 0.36), -0.37, -0.36), 1.34, 0.18, '#3fd17a');
  add(f.at(...u(0.3, 0.34), f.D + 0.16, f.D + 0.2), 0, 1.9, RAIL);
  add(f.at(...u(0.26, 0.38), f.D + 0.12, f.D + 0.24), 1.6, 0.2, '#e6f0f4');
}
