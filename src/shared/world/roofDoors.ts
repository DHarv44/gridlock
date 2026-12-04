// Roof doors: a building whose stairwell climbs to its top floor (world/stairs.ts) has a stair
// housing on its roof, right over the stairwell (on a tower, often its podium's roof: the stairs run
// up the side), its door opening onto that roof. Walk out of it onto the roof (where a helicopter can
// set down), or in through it and down the stairs. Shared so the server's walls and doorway match the
// housing the client draws (render/rooftops.ts). Worked out from the city alone.
import type { Rect } from '../math';
import type { City } from './cityTypes';
import { groundOf } from './levels';
import { type Mass, massesFor } from './massing';
import { stairwellOn } from './stairs';

export interface RoofDoor {
  /** The interior (index) and building whose roof it's on. */
  k: number; bi: number;
  /** The housing's walls on the street map, and its height above the roof. */
  house: Rect; tall: number;
  /** The doorway (the middle of one of the housing's walls) and the way out of it (a unit vector). */
  door: { x: number; y: number }; out: { x: number; y: number };
  /** Where you come out onto the roof, and the roof's height there. */
  step: { x: number; y: number }; h: number;
}

/** The housing's wall and height; how far out of the door you come onto the roof; the least room
 *  round the step (to the roof's edge, or a higher block). */
const T = 0.3, TALL = 2.6, STEP_OUT = 1.1, CLEAR = 0.6;

const inside = (r: Rect, x: number, y: number, m = 0) => x >= r.x0 + m && x <= r.x1 - m && y >= r.y0 + m && y <= r.y1 - m;

/** The highest of a building's roofs over a point, or undefined. */
export function topAt(ms: Mass[], x: number, y: number, m = 0): Mass | undefined {
  let top: Mass | undefined;
  for (const s of ms) if (inside(s.r, x, y, m) && (!top || s.h > top.h)) top = s;
  return top;
}

/** Anything taller than the roof (a block of this building, or a building next door) within CLEAR of
 *  a point: no room to come out there. */
export const walled = (all: Mass[], roof: Mass, x: number, y: number) => all.some((s) => s !== roof && s.h > roof.h + 0.3 && inside(s.r, x, y, -CLEAR));

/** The masses of the buildings round a roof (theirs can stand right against its edge). */
export function neighbours(city: City, bi: number, r: Rect): Mass[] {
  const out: Mass[] = [];
  city.buildings.forEach((o, oi) => {
    if (oi === bi || o.rect.x1 < r.x0 - 3 || o.rect.x0 > r.x1 + 3 || o.rect.y1 < r.y0 - 3 || o.rect.y0 > r.y1 + 3) return;
    out.push(...massesFor(o, city.seed, oi));
  });
  return out;
}

/** Every roof door in the city (one at most a building). */
export function roofDoors(city: City): RoofDoor[] {
  const out: RoofDoor[] = [];
  city.interiors.forEach((i, k) => {
    // The top floor's stairwell; a building with only stairs to the roof (world/roofStairs.ts), the ground floor's.
    const n = i.floors.length, s = stairwellOn(i, n);
    const b = city.buildings[i.building];
    if (!s?.roof || !b || b.obb || b.kind === 'house') return;
    const ms = massesFor(b, city.seed, i.building);
    const g0 = groundOf(s.rect.x0, s.rect.y0), g1 = groundOf(s.rect.x1, s.rect.y1);
    const roof = topAt(ms, (g0.x + g1.x) / 2, (g0.y + g1.y) / 2);
    if (!roof) return;
    // Over the stairwell, inside the roof it stands on (flush with its parapet at the edge).
    const r = roof.r, house = {
      x0: Math.max(r.x0, g0.x - T), y0: Math.max(r.y0, g0.y - T),
      x1: Math.min(r.x1, g1.x + T), y1: Math.min(r.y1, g1.y + T),
    };
    if (house.x1 - house.x0 < 1.6 || house.y1 - house.y0 < 1.6) return;
    const cx = (house.x0 + house.x1) / 2, cy = (house.y0 + house.y1) / 2;
    // The door: on the side the stairwell's own door is, if that opens onto this roof; else the
    // first side that does.
    const sides = [s.out, { x: -s.out.y, y: s.out.x }, { x: s.out.y, y: -s.out.x }, { x: -s.out.x, y: -s.out.y }];
    const all = [...ms, ...neighbours(city, i.building, b.rect)];
    for (const o of sides) {
      const half = Math.abs(o.x) > 0.5 ? (house.x1 - house.x0) / 2 : (house.y1 - house.y0) / 2;
      const door = { x: cx + o.x * half, y: cy + o.y * half };
      const step = { x: door.x + o.x * STEP_OUT, y: door.y + o.y * STEP_OUT };
      if (topAt(ms, step.x, step.y, CLEAR) !== roof || walled(all, roof, step.x, step.y)) continue;
      out.push({ k, bi: i.building, house, tall: TALL, door, out: { x: o.x, y: o.y }, step, h: roof.h });
      return;
    }
  });
  return out;
}
