// Aim help on a controller at eye level (docs/PLAN.md O, C4), the way console shooters do it: the
// right stick turns slower while the crosshair's over someone, and bringing Aim up snaps gently
// toward whoever's nearest the crosshair. The mouse stays raw (game/input.ts never asks this).
import { angleDiff } from '../../shared/math';

const DEG = Math.PI / 180;
/** Within this of someone (rad) the turn slows, down to SLOW at dead on. */
const SLOW_CONE = 6 * DEG, SLOW = 0.45;
/** Aim brought up: someone within this (rad) is swung this share of the way onto. */
const SNAP_CONE = 10 * DEG, SNAP = 0.7;

/** Who's nearest the crosshair looking along `yaw` within `cone` (rad): the way to them, or null. */
export type FindTarget = (yaw: number, cone: number) => number | null;

const NONE = { slow: 1, snap: 0 };

export class PadAim {
  private was = false;

  /** This frame: how much of the stick's turn to keep (0..1), and a turn (rad) to add now. `find`
   *  null: no help this frame (the mouse, or not aiming or firing). */
  step(yaw: number, aiming: boolean, find: FindTarget | null): { slow: number; snap: number } {
    if (!find) { this.was = aiming; return NONE; }
    let snap = 0;
    if (aiming && !this.was) {
      const to = find(yaw, SNAP_CONE);
      if (to !== null) { snap = angleDiff(yaw, to) * SNAP; yaw += snap; }
    }
    this.was = aiming;
    const near = find(yaw, SLOW_CONE);
    const slow = near === null ? 1 : SLOW + (1 - SLOW) * Math.min(1, Math.abs(angleDiff(yaw, near)) / SLOW_CONE);
    return { slow, snap };
  }
}
