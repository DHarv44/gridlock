// Putting things down in a room of yours (docs/GROW.md, Placement): a pot, a lamp, later anything a
// pack marks `place`. Shared so the client's ghost says what the server will: where a thing snaps
// to, what it covers, and whether it fits. The server keeps the list (server/game/items/placements.ts).
import type { Rect } from './math';
import { ITEMS } from './packs';
import type { PlaceSpec } from './packs/types';
import type { City } from './world/cityTypes';
import { doorsOf, type Door } from './world/doors';
import type { Box2 } from './world/shapes';

/** The placing grid (m): footprints are whole cells of it, lined up with the world's axes. */
export const GRID = 0.5;
/** How far from you a thing can be put down or picked up (m). */
export const REACH = 2.6;
/** A doorway's way through kept clear: past its opening's ends, and in and out of the wall (m). */
const DOOR_SIDE = 0.2, DOOR_DEEP = 1.1;
/** A solid thing's collision box stands this far in from its footprint (m): a pot is round. */
const SOLID_IN = 0.06;

/** Something put down: `i` the item (ITEMS index), `k` the room (city.interiors index), its middle,
 *  `r` quarter turns, `on` what it stands on (another placed thing's id). `mine`: yours (client). */
export interface Placed { id: number; i: number; k: number; x: number; y: number; r: number; on?: number; mine?: boolean; stage?: number; wilt?: boolean }

export const placeSpec = (i: number): PlaceSpec | undefined => ITEMS[i]?.place;

/** Its footprint (m), [across x, along y], turned `r` quarter turns. */
export function footOf(spec: PlaceSpec, r: number): [number, number] {
  const [a, d] = spec.cells;
  return r % 2 ? [d * GRID, a * GRID] : [a * GRID, d * GRID];
}

/** Where a thing aimed at (x, y) lands: its footprint's edges on the grid. */
export function snap(spec: PlaceSpec, r: number, x: number, y: number): { x: number; y: number } {
  const [w, d] = footOf(spec, r);
  return { x: Math.round((x - w / 2) / GRID) * GRID + w / 2, y: Math.round((y - d / 2) / GRID) * GRID + d / 2 };
}

export function rectOf(spec: PlaceSpec, r: number, x: number, y: number): Rect {
  const [w, d] = footOf(spec, r);
  return { x0: x - w / 2, y0: y - d / 2, x1: x + w / 2, y1: y + d / 2 };
}

const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 - 1e-6 && b.x0 < a.x1 - 1e-6 && a.y0 < b.y1 - 1e-6 && b.y0 < a.y1 - 1e-6;

const doorCache = new WeakMap<City, Map<number, Door[]>>();
/** The ground-floor doorways of room k. */
function doorsIn(city: City, k: number): Door[] {
  let m = doorCache.get(city);
  if (!m) {
    m = new Map();
    for (const d of doorsOf(city)) if (d.f === 0) m.set(d.k, [...(m.get(d.k) ?? []), d]);
    doorCache.set(city, m);
  }
  return m.get(k) ?? [];
}

/** The space a doorway needs kept clear. */
function doorWay(d: Door): Rect {
  const along = d.half + DOOR_SIDE;
  return Math.abs(d.ux) > 0.5
    ? { x0: d.x - along, x1: d.x + along, y0: d.y - DOOR_DEEP, y1: d.y + DOOR_DEEP }
    : { x0: d.x - DOOR_DEEP, x1: d.x + DOOR_DEEP, y0: d.y - along, y1: d.y + along };
}

export type Fit = { ok: true; x: number; y: number; on?: number } | { ok: false; x: number; y: number; why: string };

/** Whether item `i` turned `r` fits in room `k` aimed at (x, y), among `placed` (everything put down
 *  there): where it lands, and what it stands on. Something that goes on a thing (`on`) lands on
 *  the nearest free one under the aim. */
export function fits(city: City, k: number, i: number, r: number, x: number, y: number, placed: readonly Placed[]): Fit {
  const spec = placeSpec(i), room = city.interiors[k];
  if (!spec || !room) return { ok: false, x, y, why: 'That doesn\'t go here.' };
  if (spec.on) {
    const free = placed.filter((p) => p.k === k && placeSpec(p.i)?.tag === spec.on && !placed.some((q) => q.on === p.id));
    const under = free.find((p) => { const s = placeSpec(p.i)!, R = rectOf(s, p.r, p.x, p.y); return x >= R.x0 && x <= R.x1 && y >= R.y0 && y <= R.y1; });
    return under ? { ok: true, x: under.x, y: under.y, on: under.id } : { ok: false, x, y, why: `It goes on a ${spec.on}.` };
  }
  const at = snap(spec, r, x, y), R = rectOf(spec, r, at.x, at.y), I = room.room;
  const no = (why: string): Fit => ({ ok: false, ...at, why });
  if (R.x0 < I.x0 - 1e-6 || R.x1 > I.x1 + 1e-6 || R.y0 < I.y0 - 1e-6 || R.y1 > I.y1 + 1e-6) return no('Not enough room there.');
  if (room.walls.some((w) => overlaps(R, w.rect))) return no('There\'s a wall in the way.');
  if (room.props.some((p) => overlaps(R, p.rect))) return no('Something\'s already there.');
  if (doorsIn(city, k).some((d) => overlaps(R, doorWay(d)))) return no('Keep the doorway clear.');
  for (const p of placed) {
    const s = placeSpec(p.i);
    if (p.k === k && s && !s.on && overlaps(R, rectOf(s, p.r, p.x, p.y))) return no('Something\'s already there.');
  }
  return { ok: true, ...at };
}

/** The collision boxes of what's put down (the solid things), for StaticWorld.placed. */
export function solidBoxes(placed: readonly Placed[]): Box2[] {
  const out: Box2[] = [];
  for (const p of placed) {
    const s = placeSpec(p.i);
    if (!s?.solid || s.on) continue;
    const R = rectOf(s, p.r, p.x, p.y);
    out.push({ x0: R.x0 + SOLID_IN, y0: R.y0 + SOLID_IN, x1: R.x1 - SOLID_IN, y1: R.y1 - SOLID_IN, h: s.h });
  }
  return out;
}
