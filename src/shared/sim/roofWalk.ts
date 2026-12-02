// Walking on roofs: out of a helicopter set down on one, or out of its roof door (world/roofDoors.ts).
// A walker's body.alt is the roof's height; walls lower than it don't stop them, and the parapet does.
import type { StaticWorld } from '../world/collision';

/** Above this a walker is up on a roof (body.alt: the roof's height), not on the street. */
export const ROOF_MIN = 0.5;
const R = 0.35; // a walker's radius (physics.ts PED_RADIUS)

/** Can a walker stand at (x, y) on a roof at height alt: all of them on it, none of them in a
 *  taller block of the building rising from it (a tower's shaft from its podium)? */
export const onRoof = (world: StaticWorld, x: number, y: number, alt: number): boolean =>
  world.floorAt(x, y, R) >= alt - 0.3 && world.floorAt(x, y, -R) <= alt + 0.3;

/** Someone on a roof who moved from (px, py) is held back by the parapet: they slide along the
 *  edge or stay put, never stepping off. */
export function holdOnRoof(b: { x: number; y: number; vx: number; vy: number; alt: number }, px: number, py: number, world: StaticWorld): void {
  if (b.alt <= ROOF_MIN) return;
  const on = (x: number, y: number) => onRoof(world, x, y, b.alt);
  if (on(b.x, b.y)) return;
  // Left up in the air with no roof where they started (set down by something that forgot their
  // height): down onto whatever's under them.
  if (!on(px, py)) { const f = world.floorAt(b.x, b.y, R); b.alt = f > ROOF_MIN ? f : 0; return; }
  if (on(b.x, py)) { b.y = py; b.vy = 0; }
  else if (on(px, b.y)) { b.x = px; b.vx = 0; }
  else { b.x = px; b.y = py; b.vx = 0; b.vy = 0; }
}
