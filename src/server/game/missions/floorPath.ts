// A walk across one floor of a building (an apartment, an office floor, a lobby), round its walls and
// furniture: a breadth-first search over a fine grid of the floor, each cell open if a person fits
// there in the collision world, cut down to the fewest straight legs that clear everything. For
// someone indoors on a job (missions/watch.ts: a mark making a run for it), where the street's
// detour planner doesn't reach.
import type { Rect } from '../../../shared/math';
import { PED_RADIUS } from '../../../shared/sim/physics';
import type { World } from '../world';

/** Grid step (m), fine enough that a doorway always has cells down its middle; most cells a
 *  search looks at. */
const STEP = 0.15, MAX_CELLS = 90000;
/** How far round the two ends (m) a search over a big floor looks; how far round where he starts
 *  counts as open whatever's there. */
const MARGIN = 8, FREE = 0.45;
/** The grid's cells: a hair under a person, so a doorway's middle counts as open. A leg drawn
 *  straight between them: a person and a hair to spare, so he doesn't graze the frame. */
const CELL_R = PED_RADIUS - 0.03, LEG_R = PED_RADIUS + 0.02;

type Pt = { x: number; y: number };

/** `doors`: a shut door counts as solid (a straight walk); left out, a doorway's open whatever its
 *  door is doing (the grid: a door opens as you walk square into it). */
const open = (w: World, x: number, y: number, r = CELL_R, doors = false) => !w.statics.resolveCircle({ x, y }, r, 0, doors);

/** Whether a person walks straight from a to b without touching anything (a shut door included:
 *  the way through one is square on, up to it and through). */
export function straight(w: World, a: Pt, b: Pt): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / STEP);
  for (let k = 1; k < n; k++) if (!open(w, a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n, LEG_R, true)) return false;
  return true;
}

/** The legs (not counting `from`) from `from` to `to` within `area`, or null: no way through. */
export function floorPath(w: World, from: Pt, to: Pt, area: Rect): Pt[] | null {
  // The ends always inside it (the front door's spot is out on the sidewalk).
  area = {
    x0: Math.min(area.x0, from.x - 1, to.x - 1), y0: Math.min(area.y0, from.y - 1, to.y - 1),
    x1: Math.max(area.x1, from.x + 1, to.x + 1), y1: Math.max(area.y1, from.y + 1, to.y + 1),
  };
  // A big floor: only round the two ends (the way between them rarely strays further).
  if (((area.x1 - area.x0) / STEP) * ((area.y1 - area.y0) / STEP) > MAX_CELLS) area = {
    x0: Math.max(area.x0, Math.min(from.x, to.x) - MARGIN), y0: Math.max(area.y0, Math.min(from.y, to.y) - MARGIN),
    x1: Math.min(area.x1, Math.max(from.x, to.x) + MARGIN), y1: Math.min(area.y1, Math.max(from.y, to.y) + MARGIN),
  };
  const cols = Math.ceil((area.x1 - area.x0) / STEP) + 1, rows = Math.ceil((area.y1 - area.y0) / STEP) + 1;
  if (cols * rows > MAX_CELLS) return null;
  const cell = (p: Pt) => [Math.round((p.x - area.x0) / STEP), Math.round((p.y - area.y0) / STEP)] as const;
  const at = (i: number, j: number): Pt => ({ x: area.x0 + i * STEP, y: area.y0 + j * STEP });
  const [si, sj] = cell(from), [ti, tj] = cell(to);
  const back = new Int32Array(cols * rows).fill(-1);
  const key = (i: number, j: number) => j * cols + i;
  const start = key(si, sj), goal = key(ti, tj);
  if (Math.min(si, sj, ti, tj) < 0 || Math.max(si, ti) >= cols || Math.max(sj, tj) >= rows) return null;
  back[start] = start;
  const queue = [start];
  for (let q = 0; q < queue.length && back[goal] < 0; q++) {
    const c = queue[q], i = c % cols, j = (c - i) / cols;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const ni = i + di, nj = j + dj, k = key(ni, nj);
      if (ni < 0 || nj < 0 || ni >= cols || nj >= rows || back[k] >= 0) continue;
      const p = at(ni, nj);
      // The ends always count as open (a doorway's middle), and so does right round where he starts:
      // someone squeezed in among the furniture, or shoved there, steps out of it.
      if (k !== goal && Math.hypot(p.x - from.x, p.y - from.y) > FREE && !open(w, p.x, p.y)) continue;
      back[k] = c;
      queue.push(k);
    }
  }
  if (back[goal] < 0) return null;
  const cells: Pt[] = [];
  for (let c = goal; c !== start; c = back[c]) cells.push(at(c % cols, (c - (c % cols)) / cols));
  cells.reverse();
  cells[cells.length - 1] = to;
  // Pull the string: from each leg's start, as far along as it can see.
  const legs: Pt[] = [];
  let here = from;
  for (let k = 0; k < cells.length;) {
    let far = k;
    for (let m = cells.length - 1; m > k; m--) if (straight(w, here, cells[m])) { far = m; break; }
    legs.push(cells[far]);
    here = cells[far];
    k = far + 1;
  }
  return legs;
}
