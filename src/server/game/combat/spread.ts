// How wide a gun's shots go this moment, as a share of the weapon's own spread (combat/fire.ts):
// aimed at eye level and standing still, tight; aimed while walking, a little looser; running
// about without aiming, wider. One function for every term, so other effects (bloom from firing
// on) join here.
import type { Ped } from '../entities';

/** Aiming (BTN.steady) and still; aiming on the move. */
const STEADY_STILL = 0.5, STEADY_MOVING = 0.75;
/** On foot, not aiming, faster than this share of a run: the spread widens by RUNNING. */
const RUN_SHARE = 0.8, RUNNING = 1.25;
/** Below this speed (m/s) you're standing still. */
const STILL = 0.3;

export function spreadMul(p: Ped): number {
  if (p.vehicle) return 1;
  const speed = Math.hypot(p.body.vx, p.body.vy);
  if (p.steady) return speed < STILL ? STEADY_STILL : STEADY_MOVING;
  return speed > p.spec.runSpeed * RUN_SHARE ? RUNNING : 1;
}
