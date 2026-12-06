// Your own melee blow in first person (render/fpWeapon.ts), on the server's timeline (shared/
// meleeSwing.ts blowProgress: wound up by 0.28, through the middle around 0.46, recovered by 1): a
// bat drawn back up by your right shoulder and swept flat across the whole view to over your left;
// a one-handed weapon cocked back and cut across (light) or raised high and chopped down from the
// top right to the bottom left (heavy), the free fist out on guard and pulled in as it goes; a blade
// driven straight in; a jab or a hook. Each row is how far the hand is from its grip's rest pose
// (render/fpRig.ts): [t, x y z (m: right, up, toward you), pitch up, yaw left, roll (rad), the free
// fist x y z].
import type { Grip } from './fpRig';
import { type Keys, mixKeys } from './keyframes';

const ZERO = [0, 0, 0, 0, 0, 0, 0, 0, 0];

const BAT_LIGHT: Keys = [
  [0, ...ZERO],
  [0.2, -0.01, 0.13, 0.01, 0.2, -0.4, -0.3, 0, 0, 0],
  [0.28, -0.02, 0.18, 0.02, 0.3, -0.55, -0.4, 0, 0, 0],
  [0.38, 0, 0.16, -0.06, -0.5, -0.3, -0.8, 0, 0, 0],
  [0.46, -0.2, 0.15, -0.14, -0.85, 0.55, -1, 0, 0, 0],
  [0.56, -0.4, 0.16, -0.06, -0.8, 1.4, -0.9, 0, 0, 0],
  [0.68, -0.38, 0.24, 0.04, -0.2, 2.1, -0.5, 0, 0, 0],
  [0.85, -0.2, 0.05, 0, -0.3, 0.9, 0, 0, 0, 0],
  [1, ...ZERO],
];
const BAT_HEAVY: Keys = [
  [0, ...ZERO],
  [0.2, -0.01, 0.17, 0.02, 0.3, -0.55, -0.4, 0, 0, 0],
  [0.28, -0.03, 0.24, 0.04, 0.45, -0.75, -0.5, 0, 0, 0],
  [0.38, 0, 0.19, -0.04, -0.45, -0.4, -0.9, 0, 0, 0],
  [0.46, -0.2, 0.16, -0.16, -0.9, 0.55, -1.1, 0, 0, 0],
  [0.56, -0.44, 0.16, -0.08, -0.9, 1.5, -1, 0, 0, 0],
  [0.7, -0.4, 0.28, 0.06, -0.15, 2.35, -0.6, 0, 0, 0],
  [0.86, -0.22, 0.05, 0, -0.3, 1, 0, 0, 0, 0],
  [1, ...ZERO],
];
const ARM_LIGHT: Keys = [
  [0, ...ZERO],
  [0.2, 0.02, 0.12, 0.04, -0.05, -0.8, -0.45, -0.01, 0.04, -0.06],
  [0.28, 0.03, 0.15, 0.05, -0.05, -1.05, -0.55, -0.01, 0.05, -0.08],
  [0.4, 0.03, 0.14, -0.06, -0.75, -0.65, -0.95, -0.05, -0.06, 0.06],
  [0.46, -0.17, 0.12, -0.12, -0.95, -0.05, -1.05, -0.09, -0.14, 0.14],
  [0.56, -0.37, 0.12, -0.04, -0.95, 0.75, -0.95, -0.1, -0.18, 0.16],
  [0.66, -0.33, 0.1, 0.04, -0.85, 1.25, -0.65, -0.1, -0.18, 0.16],
  [0.85, -0.17, -0.02, 0.02, -0.35, 0.45, -0.15, -0.03, -0.06, 0.04],
  [1, ...ZERO],
];
const ARM_HEAVY: Keys = [
  [0, ...ZERO],
  [0.2, 0.02, 0.2, 0.03, 0.6, -0.6, 0.05, 0.18, 0.24, 0.08],
  [0.28, 0.02, 0.26, 0.04, 0.95, -0.75, 0.05, 0.22, 0.3, 0.12],
  [0.4, -0.03, 0.17, -0.04, 0, -0.45, -0.25, 0.02, 0.04, 0.06],
  [0.46, -0.13, 0.05, -0.14, -1.05, -0.15, -0.45, -0.09, -0.14, 0.14],
  [0.56, -0.25, -0.09, -0.06, -1.95, 0.25, -0.55, -0.1, -0.18, 0.16],
  [0.68, -0.31, -0.15, 0.04, -2.15, 0.55, -0.45, -0.1, -0.18, 0.16],
  [0.86, -0.12, -0.09, 0.02, -0.85, 0.25, -0.15, -0.03, -0.06, 0.04],
  [1, ...ZERO],
];
const STAB_LIGHT: Keys = [
  [0, ...ZERO],
  [0.28, 0.02, 0.01, 0.08, 0.05, -0.15, 0, -0.01, 0.04, -0.06],
  [0.44, -0.08, 0.03, -0.26, -0.3, -0.25, 0, -0.06, -0.1, 0.1],
  [0.58, -0.07, 0.02, -0.22, -0.28, -0.22, 0, -0.06, -0.1, 0.1],
  [0.82, -0.02, 0, -0.04, -0.05, -0.05, 0, -0.01, -0.02, 0.02],
  [1, ...ZERO],
];
const STAB_HEAVY: Keys = [
  [0, ...ZERO],
  [0.28, 0.05, 0.03, 0.14, 0.1, -0.2, 0, -0.01, 0.05, -0.08],
  [0.44, -0.1, 0.04, -0.34, -0.32, -0.28, 0, -0.07, -0.12, 0.12],
  [0.6, -0.09, 0.03, -0.3, -0.3, -0.26, 0, -0.07, -0.12, 0.12],
  [0.84, -0.02, 0, -0.05, -0.05, -0.05, 0, -0.01, -0.02, 0.02],
  [1, ...ZERO],
];
/** Fists: the striking fist (as the rest of the rows' hand) and the guarding one (the free fist's
 *  columns), for a right; a left is the same mirrored. */
const JAB: Keys = [
  [0, ...ZERO],
  [0.28, 0.02, 0, 0.06, 0.05, 0, 0, 0, 0, 0],
  [0.44, -0.09, 0.06, -0.22, -0.25, 0, 0, 0, -0.02, 0.04],
  [0.56, -0.085, 0.055, -0.2, -0.24, 0, 0, 0, -0.02, 0.04],
  [0.8, -0.02, 0.01, -0.04, -0.05, 0, 0, 0, 0, 0],
  [1, ...ZERO],
];
const HOOK: Keys = [
  [0, ...ZERO],
  [0.28, 0.1, 0.02, 0.1, 0.1, -0.4, 0.3, 0, 0.02, -0.02],
  [0.4, 0.05, 0.06, -0.12, -0.1, -0.1, 0.5, 0, 0, 0.02],
  [0.48, -0.12, 0.07, -0.22, -0.2, 0.5, 0.7, 0.02, -0.02, 0.06],
  [0.58, -0.2, 0.05, -0.16, -0.15, 0.7, 0.6, 0.02, -0.02, 0.06],
  [0.82, -0.05, 0, -0.03, -0.03, 0.1, 0.1, 0, 0, 0],
  [1, ...ZERO],
];

const KEYS: Partial<Record<Grip, [Keys, Keys]>> = {
  bat: [BAT_LIGHT, BAT_HEAVY], blade: [ARM_LIGHT, ARM_HEAVY], stab: [STAB_LIGHT, STAB_HEAVY], fists: [JAB, HOOK],
};

/** A blow's offsets from rest: the hand, its turn, the free fist. */
export interface FpBlow { x: number; y: number; z: number; pitch: number; yaw: number; roll: number; fx: number; fy: number; fz: number }
const row: number[] = [], tmp: number[] = [];

/** Your blow `u` through (0..1), `heavy` of the way to a heavy one, holding `grip`, into `out`; false
 *  when the grip has no swing here (guns, throws). */
export function fpBlow(grip: Grip, u: number, heavy: number, out: FpBlow): boolean {
  const keys = KEYS[grip];
  if (!keys) return false;
  mixKeys(keys[0], keys[1], u, heavy, row, tmp);
  out.x = row[0]; out.y = row[1]; out.z = row[2];
  out.pitch = row[3]; out.yaw = row[4]; out.roll = row[5];
  out.fx = row[6]; out.fy = row[7]; out.fz = row[8];
  return true;
}

/** Guarding (Aim held: server combat/meleeGuard.ts), the same layout as a blow's row: a bat brought
 *  up level across the view, a blade raised slanting across, a knife held out low, fists up close
 *  covering the face; the free fist up too. */
const GUARD: Partial<Record<Grip, readonly number[]>> = {
  bat: [-0.05, 0.07, -0.03, -0.75, 0.8, -0.5, 0, 0, 0],
  blade: [-0.06, 0.08, 0.02, -0.2, 0.3, -0.4, 0.02, 0.07, 0.05],
  stab: [-0.03, 0.06, 0, -0.1, 0.1, 0, 0.02, 0.07, 0.05],
  fists: [-0.03, 0.08, 0.06, 0.25, 0, 0, 0.03, 0.08, 0.06],
};

/** Adds `k` (0..1) of `grip`'s guard to `out`; false when it has none (guns, throws). */
export function fpGuard(grip: Grip, k: number, out: FpBlow): boolean {
  const g = GUARD[grip];
  if (!g) return false;
  out.x = g[0] * k; out.y = g[1] * k; out.z = g[2] * k;
  out.pitch = g[3] * k; out.yaw = g[4] * k; out.roll = g[5] * k;
  out.fx = g[6] * k; out.fy = g[7] * k; out.fz = g[8] * k;
  return true;
}
