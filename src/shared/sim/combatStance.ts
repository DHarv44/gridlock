// Deterministic stance transitions: the rendered height is also the damage and muzzle height.
import { BTN } from '../protocol';

export const CROUCH_DROP = 0.55;
export const CROUCH_PACE = 0.45;
export const CROUCH_SECONDS = 0.2;
export const HEAD_GAP = 0.04;
export const stanceDrop = (crouched: boolean | number = false): number =>
  CROUCH_DROP * (typeof crouched === 'boolean' ? Number(crouched) : Number.isFinite(crouched) ? Math.max(0, Math.min(1, crouched)) : 0);
export const stanceOf = (p: { crouched?: boolean; crouchAmount?: number }): number => p.crouchAmount ?? Number(!!p.crouched);

/** A request, not a client-supplied height. Jump asks to stand; head clearance can veto it. */
export function crouchFor(buttons: number, unavailable = false): boolean {
  return !unavailable && !!(buttons & BTN.crouch) && !(buttons & BTN.jump);
}
/** A standing release is held until the whole standing body fits. No stand/crouch oscillation. */
export function stepCrouch(amount: number, requested: boolean, dt: number, canStand = true): number {
  const from = Math.max(0, Math.min(1, Number.isFinite(amount) ? amount : 0));
  const to = requested || !canStand ? 1 : 0;
  const step = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0)) / CROUCH_SECONDS;
  return from < to ? Math.min(to, from + step) : Math.max(to, from - step);
}
