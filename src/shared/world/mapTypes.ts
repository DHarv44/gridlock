// A hand-made map (a universe's WorldSpec.map): real places in the right relation, roads and
// buildings at any angle, instead of a city generated on a north-south grid from a seed.
// world/authored.ts turns it into the same City the rest of the engine reads.
//
// Determinism: server and every client build the city from this data and must agree to the bit, so
// nothing here is an angle. Directions are vectors (any length; normalized with Math.sqrt, which is
// exact everywhere), shapes are corners. A universe may compute its map with arithmetic and Rng.

export interface Pt { x: number; y: number }

/** What a road is made of: a paved city street, red brick, or a dirt road (no curb, no markings). */
export type Surface = 'paved' | 'brick' | 'dirt';

export interface MapNode {
  id: string;
  x: number; y: number;
  /** A signal at this junction (traffic lights or a policeman's semaphore). */
  lights?: boolean;
}

export interface MapRoad {
  /** Node ids it runs between. */
  a: string; b: string;
  /** Curb to curb, meters. */
  width: number;
  /** Lanes each way. */
  lanes: number;
  surface: Surface;
  /** Sidewalk each side, meters (0: none, the usual on a dirt road). */
  sidewalk?: number;
  /** Over water. */
  bridge?: boolean;
  name?: string;
}

/** A building: a box `len` long along `along` (a direction) and `depth` deep, centered on `at`. Its
 *  front faces `front` (default: the right of `along`, turned a quarter clockwise on screen). */
export interface MapBuilding {
  at: Pt;
  along: Pt;
  len: number;
  depth: number;
  h: number;
  kind: 'block' | 'tower' | 'house' | 'warehouse' | 'hangar';
  wall: string;
  roof: string;
  /** Lit-window density, 0..1. */
  windows: number;
  /** A business here: its service (the universe's SERVICES id) and name; the door is on its front. */
  service?: { id: string; name: string };
  sign?: string;
  front?: Pt;
}

/** Solid things that aren't buildings: kilns, stacks, fences, walls, tanks (a box, as a building). */
export interface MapObstacle {
  at: Pt; along: Pt; len: number; depth: number; h: number; color: string;
  kind: 'container' | 'fence' | 'wall' | 'crane' | 'pump' | 'pole' | 'rock' | 'fountain' | 'zoo' | 'harbour';
}

/** A painted patch of ground: a yard, a field, a cement works' dust, a vacant lot. */
export interface MapGround { poly: Pt[]; color: string }

/** Which zone and district a stretch of map belongs to (the universe's ZONES and DISTRICTS ids). */
export interface MapArea { poly: Pt[]; zone: string; district: string }

export interface AuthoredMap {
  nodes: MapNode[];
  roads: MapRoad[];
  buildings: MapBuilding[];
  obstacles?: MapObstacle[];
  /** Rivers, ponds, lakes: polygons of water. */
  water: Pt[][];
  /** Zones and districts by polygon; the first that holds a point wins, else `defaultArea`. */
  areas: MapArea[];
  defaultArea: { zone: string; district: string };
  ground?: MapGround[];
  trees?: (Pt & { r: number })[];
  /** Curbside parking: a spot and the way the car points. */
  parking?: (Pt & { dir: Pt })[];
}

/** An oriented box, no angle: center, unit axis `u` (its length runs along it), half length and
 *  half width. The axis-aligned `rect` kept beside it bounds it (grids, culling, rough queries). */
export interface Obb2 { cx: number; cy: number; ux: number; uy: number; hl: number; hw: number }

/** Unit vector along (x, y); (1, 0) for a zero vector. */
export function unit(x: number, y: number): Pt {
  const l = Math.sqrt(x * x + y * y);
  return l > 0 ? { x: x / l, y: y / l } : { x: 1, y: 0 };
}

/** The box's four corners, counter-clockwise on screen from its back-left. */
export function obbCorners(o: Obb2): Pt[] {
  const ax = o.ux * o.hl, ay = o.uy * o.hl, bx = -o.uy * o.hw, by = o.ux * o.hw;
  return [
    { x: o.cx - ax - bx, y: o.cy - ay - by }, { x: o.cx + ax - bx, y: o.cy + ay - by },
    { x: o.cx + ax + bx, y: o.cy + ay + by }, { x: o.cx - ax + bx, y: o.cy - ay + by },
  ];
}

/** The axis-aligned box round an oriented one. */
export function obbBounds(o: Obb2): { x0: number; y0: number; x1: number; y1: number } {
  const ex = Math.abs(o.ux) * o.hl + Math.abs(o.uy) * o.hw, ey = Math.abs(o.uy) * o.hl + Math.abs(o.ux) * o.hw;
  return { x0: o.cx - ex, y0: o.cy - ey, x1: o.cx + ex, y1: o.cy + ey };
}

/** Is (x, y) inside the box, `inset` meters in from its edges? */
export function inObb(o: Obb2, x: number, y: number, inset = 0): boolean {
  const dx = x - o.cx, dy = y - o.cy;
  return Math.abs(dx * o.ux + dy * o.uy) <= o.hl - inset && Math.abs(-dx * o.uy + dy * o.ux) <= o.hw - inset;
}

/** Is (x, y) inside the polygon (even-odd)? */
export function inPoly(poly: Pt[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a.y > y) !== (b.y > y) && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
