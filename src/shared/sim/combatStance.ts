// Combat stance rules shared by input prediction, movement, cameras, guns and hit volumes.
import { BTN } from '../protocol';

/** Crouching lowers the upper body, eyes and muzzle by the same number of meters. */
export const CROUCH_DROP = 0.55;
/** Crouch takes priority over sprint and the ordinary aimed walk. */
export const CROUCH_PACE = 0.45;

/** Held, never latched. Jumping and unavailable states cancel it on both ends. */
export function crouchFor(buttons: number, unavailable = false): boolean {
  return !unavailable && !!(buttons & BTN.crouch) && !(buttons & BTN.jump);
}

export const stanceDrop = (crouched = false): number => crouched ? CROUCH_DROP : 0;
