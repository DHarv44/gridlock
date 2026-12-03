// Peeing on a wall (ped pack `pees`: a bum): now and then he looks round for something to stand
// against (a building's wall, a tree, a post: whatever the statics have nearby), walks up to it,
// faces it and pees for a few seconds (snapshot PF.pee: the client draws the stream and the
// puddle), then goes back to what he was doing. Trouble (a noise, a hit) breaks it off like any task.
import { PEE_OFF } from '../../../shared/protocol';
import type { Ped } from '../entities';
import type { World } from '../world';
import { moveToward, setTask } from './tasks';

/** How long he stands there (s), how far he'll go for a wall (m), and how long he'll walk to it. */
export const PEE_S = 7;
const REACH = 7;
const GIVE_UP_S = 15;
/** How far off the wall he stands (m): a little over arm's length, for an arc you can see. */
const STAND_OFF = PEE_OFF;
const DIRS = 12;

/** Every perception tick (about 0.6 s): with the odds that make it once per `pees` seconds, a
 *  wandering or loitering ped with somewhere to go goes. */
export function maybeRelieve(w: World, p: Ped): void {
  const every = p.spec.pees, ai = p.ai!;
  if (!every || p.vehicle || p.dead || p.down > 0 || p.burning > 0 || p.body.alt > 0.5) return;
  if ((ai.task !== 'wander' && ai.task !== 'stand') || ai.crossing !== 'none') return;
  if (!w.rng.chance(0.6 / every)) return;
  const spot = wallNear(w, p);
  if (!spot) return;
  setTask(p, 'pee', 0, spot.x, spot.y);
  ai.face = spot.face;
}

/** The nearest thing to pee on: a spot just off it and the way to face. */
export function wallNear(w: World, p: Ped): { x: number; y: number; face: number } | null {
  let best: { x: number; y: number; face: number; d: number } | null = null;
  const { x, y } = p.body;
  for (let k = 0; k < DIRS; k++) {
    const a = (k / DIRS) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a);
    const hit = w.statics.raycast(x, y, x + dx * REACH, y + dy * REACH, 0.8);
    if (!hit) continue;
    const d = hit.t * REACH - STAND_OFF;
    if (d < 0 || (best && d >= best.d)) continue;
    const sx = x + dx * d, sy = y + dy * d;
    if (w.map.isWater(sx, sy) || w.statics.resolveCircle({ x: sx, y: sy }, 0.3)) continue;
    best = { x: sx, y: sy, face: a, d };
  }
  return best;
}

/** The task: walk to the spot, then stand facing the wall for PEE_S (`workT` counts it). Done when
 *  finished, or if it couldn't be reached. */
export function pee(w: World, p: Ped, dt: number): boolean {
  const ai = p.ai!;
  if (ai.workT <= 0) {
    if (ai.t > GIVE_UP_S) return true;
    if (moveToward(w, p, ai.tx, ai.ty, p.spec.walkSpeed, dt) > 0.12) return false;
  }
  p.ctl.mx = 0; p.ctl.my = 0;
  p.aim = ai.face ?? p.aim;
  ai.workT += dt;
  if (ai.workT < PEE_S) return false;
  ai.face = undefined;
  return true;
}
