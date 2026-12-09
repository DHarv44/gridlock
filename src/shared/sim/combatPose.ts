// One combat pose for simulation, hit volumes, prediction, cameras and remote presentation.
import { PF } from '../protocol';
import { stanceDrop } from './combatStance';

export interface CombatPose { crouch: number; side: number; hug: number }
export const NEUTRAL_POSE: Readonly<CombatPose> = { crouch: 0, side: 0, hug: 0 };
export const PED_POSE = 12, PED_ALT = 13, PED_WORN = 14, PED_PARTS = 15;
const unit = (v: number) => Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
export const poseDrop = (p: CombatPose): number => stanceDrop(p.crouch) + p.hug * 0.22;

/** No animation extrapolation: late packets must not invent additional exposure. */
export function blendPose(a: CombatPose, b: CombatPose, t: number): CombatPose {
  const k = unit(t);
  return { crouch: a.crouch + (b.crouch - a.crouch) * k,
    side: a.side + (b.side - a.side) * k, hug: a.hug + (b.hug - a.hug) * k };
}

/** Three bytes: crouch and hug at 1/255 precision; signed lateral offset in centimeters. */
export function packPose(p: CombatPose): number {
  const side = Number.isFinite(p.side) ? Math.max(-0.75, Math.min(0.75, p.side)) : 0;
  return Math.round(unit(p.crouch) * 255) | ((Math.round(side * 100) + 75) << 8) | (Math.round(unit(p.hug) * 255) << 16);
}
export function unpackPose(code: number): CombatPose {
  return { crouch: (code & 255) / 255, side: Math.max(-75, Math.min(75, ((code >>> 8) & 255) - 75)) / 100, hug: ((code >>> 16) & 255) / 255 };
}
/** Short synthetic rows used by geometry checks have no pose tail. Live protocol 91 rows do. */
export function rowPose(d: readonly number[]): CombatPose {
  return d.length >= 14 ? unpackPose(d[PED_POSE]) : { crouch: d[6] & PF.crouch ? 1 : 0, side: 0, hug: 0 };
}
