import { EYE } from './aimRay';
import { coverLean, type Lean } from './coverLean';
import type { CombatPose } from './combatPose';
import { stanceDrop } from './combatStance';

export type SolidLine = (x0: number, y0: number, z: number, x1: number, y1: number) => boolean;
const toward = (a: number, b: number, step: number) => a + Math.max(-step, Math.min(step, b - a));
/** All heights are over the local ground; callers add terrain height when using true-height rays. */
export function stepLean(pose: CombatPose, dt: number, on: boolean, x: number, y: number, alt: number, yaw: number, solid: SolidLine, forced?: Lean): CombatPose {
  const drop = stanceDrop(pose.crouch), chest = alt + 1.2 - drop;
  const target = forced ?? (on ? coverLean(x, y, yaw, (ax, ay, bx, by) => solid(ax, ay, chest, bx, by), pose.side < 0 ? -1 : 1) : { side: 0, hug: false });
  const step = Number.isFinite(dt) ? Math.max(0, Math.min(0.1, dt)) : 0;
  let side = toward(pose.side, target.side, step * 4.5);
  const hug = toward(pose.hug, Number(target.hug), step * 7.5);
  const clear = (s: number) => {
    const bx = x - Math.sin(yaw) * s, by = y + Math.cos(yaw) * s;
    return ![chest, alt + EYE.h - drop - EYE.hug * hug, alt + 0.75 - drop * 0.5]
      .some(z => solid(x, y, Math.max(alt + 0.15, z), bx, by));
  };
  // A moving obstruction, teleport or abrupt turn invalidates an old offset immediately.
  if (side && !clear(side)) side = 0;
  return { crouch: pose.crouch, side, hug };
}
