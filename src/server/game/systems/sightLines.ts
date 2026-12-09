// What a player could see from the street: a clear line from them to a spot, not through a
// building. From above, anything past the spawn radius is off the screen anyway; at eye level a
// straight street shows a long way, so people and traffic are made, and cleared away, only where
// nobody's looking (systems/spawnPoints.ts, population.ts).
import { groundOf, isWayStrip } from '../../../shared/world/levels';
import type { World } from '../world';

/** Lines of sight are traced this far (m): past it the haze has them (client render/scene.ts). */
export const SIGHT = 250;
/** The building map's cells (m), and the step along a line. */
const CELL = 3, STEP = 2;

interface Grid { x0: number; y0: number; cols: number; rows: number; solid: Uint8Array }
const grids = new WeakMap<object, Grid>();

/** A cell's solid if its middle is inside a building's footprint (its bounding box when turned). */
export function sightGrid(w: World): Grid {
  const city = w.map.city;
  let g = grids.get(city);
  if (g) return g;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const b of city.buildings) { x0 = Math.min(x0, b.rect.x0); y0 = Math.min(y0, b.rect.y0); x1 = Math.max(x1, b.rect.x1); y1 = Math.max(y1, b.rect.y1); }
  if (!city.buildings.length) { x0 = y0 = 0; x1 = y1 = 1; }
  const cols = Math.ceil((x1 - x0) / CELL) + 1, rows = Math.ceil((y1 - y0) / CELL) + 1;
  const solid = new Uint8Array(cols * rows);
  for (const b of city.buildings) {
    const r = b.rect;
    for (let j = Math.ceil((r.y0 - y0) / CELL - 0.5); (j + 0.5) * CELL + y0 < r.y1; j++) {
      for (let i = Math.ceil((r.x0 - x0) / CELL - 0.5); (i + 0.5) * CELL + x0 < r.x1; i++) solid[j * cols + i] = 1;
    }
  }
  g = { x0, y0, cols, rows, solid };
  grids.set(city, g);
  return g;
}

function solidAt(g: Grid, x: number, y: number): boolean {
  const i = Math.floor((x - g.x0) / CELL), j = Math.floor((y - g.y0) / CELL);
  return i >= 0 && j >= 0 && i < g.cols && j < g.rows && g.solid[j * g.cols + i] === 1;
}

/** A clear line between two points on the ground (the ends' own few meters not counted: someone
 *  in a doorway, a spot on the sidewalk against a wall). */
function clear(g: Grid, ax: number, ay: number, bx: number, by: number): boolean {
  const d = Math.hypot(bx - ax, by - ay);
  for (let s = 3; s < d - 2; s += STEP) {
    const t = s / d;
    if (solidAt(g, ax + (bx - ax) * t, ay + (by - ay) * t)) return false;
  }
  return true;
}

/** A player within range has a clear line to the spot. For walker preloading, use outdoor riders only. */
export function inSight(w: World, x: number, y: number, range = SIGHT, observers: 'all' | 'riders' = 'all'): boolean {
  for (const pl of w.players.values()) {
    const p = w.peds.get(pl.pid);
    if (!p || (observers === 'riders' && !p.vehicle)) continue;
    const pos = w.pedPos(p), g = groundOf(pos.x, pos.y);
    if (observers === 'riders' && g.f !== 0 && !isWayStrip(g.f)) continue;
    if (seenFrom(w, g, x, y, range)) return true;
  }
  return false;
}

/** A clear line from a spot on the ground (where a player will be: systems/streamIn.ts) to (x, y),
 *  within `range` (m). */
export function seenFrom(w: World, from: { x: number; y: number }, x: number, y: number, range = SIGHT): boolean {
  const q = groundOf(x, y);
  if ((from.x - q.x) ** 2 + (from.y - q.y) ** 2 > range * range) return false;
  return clear(sightGrid(w), from.x, from.y, q.x, q.y);
}
