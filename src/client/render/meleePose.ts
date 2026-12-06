// A melee blow on a third-person figure, the whole body behind it (docs/MELEE.md): the weapon's path
// (a bat in both hands, a one-handed forehand or overhead chop, a thrust, a jab or a hook), and the
// weight under it: drawn back onto the back foot and coiled away through the wind-up, the front foot
// stepping in as the hips and shoulders turn through, low and leaning into the blow at contact, then
// wrapped around in the follow-through and settling back. The free hand reaches out on guard and
// pulls back to the hip as a one-handed blow goes through. Light and heavy swings have their own
// shapes, mixed as a swing grows heavy. Keys go by how far through the blow's pose it is
// (shared/meleeSwing.ts blowProgress: wound up by 0.28, through the front around 0.46, recovered by 1).
import * as THREE from 'three';
import { handOf, POLE_L, POLE_R, reach, SHOULDER_L, SHOULDER_R } from './armIk';
import { type Keys, mixKeys } from './keyframes';
import type { PedView } from './pedMesh';
import type { HoldInfo, Pose } from './weaponPose';

// A held weapon's row: [t, grip x y z, pointing x y z, body turn, weight forward, drop, lean back,
// step, free hand x y z]. Aim frame, life size (x the way they face, y up, z to the right).
const REST_BAT = [0.26, 1.18, 0.12, -0.62, 0.72, 0.3, -0.15, 0, 0, 0, 0, 0.03, 0.9, -0.36];
const REST_ARM = [0.03, 0.9, 0.36, 0.36, -0.93, 0, 0, 0, 0, 0, 0, 0.03, 0.9, -0.36];
const REST_STAB = [0.03, 0.9, 0.36, 0.94, -0.34, 0, 0, 0, 0, 0, 0, 0.03, 0.9, -0.36];
const at = (t: number, rest: number[]) => [t, ...rest];

/** Two hands: hands back by the rear shoulder, then flat through the front and wrapped around. */
const BAT_LIGHT: Keys = [
  at(0, REST_BAT),
  [0.2, 0.02, 1.4, 0.4, -0.5, 0.6, 0.62, -0.6, -0.05, 0.02, 0.06, 0.3, 0, 0, 0],
  [0.28, -0.02, 1.44, 0.42, -0.55, 0.55, 0.62, -0.75, -0.07, 0.03, 0.08, 0.35, 0, 0, 0],
  [0.38, 0.18, 1.25, 0.38, -0.2, 0.15, 0.97, -0.35, 0.02, 0.05, 0, 0.5, 0, 0, 0],
  [0.46, 0.4, 1.2, 0.12, 1, 0.05, -0.05, 0.15, 0.08, 0.06, -0.08, 0.55, 0, 0, 0],
  [0.54, 0.38, 1.22, -0.18, 0.3, 0.08, -1, 0.5, 0.09, 0.05, -0.1, 0.55, 0, 0, 0],
  [0.66, 0.18, 1.38, -0.3, -0.5, 0.45, -0.75, 0.75, 0.06, 0.03, -0.06, 0.45, 0, 0, 0],
  [0.82, 0.22, 1.25, 0, -0.3, 0.7, -0.1, 0.3, 0.02, 0.01, 0, 0.2, 0, 0, 0],
  at(1, REST_BAT),
];
/** Heavy: loaded higher and further around, leaning back on the rear foot, a long step in. */
const BAT_HEAVY: Keys = [
  at(0, REST_BAT),
  [0.2, -0.04, 1.52, 0.42, -0.6, 0.62, 0.5, -0.75, -0.09, 0.04, 0.14, 0.3, 0, 0, 0],
  [0.28, -0.1, 1.58, 0.4, -0.75, 0.5, 0.45, -1, -0.12, 0.06, 0.2, 0.35, 0, 0, 0],
  [0.38, 0.12, 1.3, 0.42, -0.3, 0.1, 0.95, -0.45, 0.04, 0.09, 0.02, 0.75, 0, 0, 0],
  [0.46, 0.42, 1.18, 0.12, 1, -0.02, -0.05, 0.25, 0.16, 0.12, -0.16, 0.85, 0, 0, 0],
  [0.54, 0.38, 1.2, -0.22, 0.25, 0, -1, 0.7, 0.17, 0.11, -0.2, 0.85, 0, 0, 0],
  [0.68, 0.12, 1.42, -0.34, -0.6, 0.5, -0.6, 1, 0.12, 0.07, -0.12, 0.7, 0, 0, 0],
  [0.84, 0.2, 1.25, -0.02, -0.3, 0.7, -0.1, 0.4, 0.04, 0.02, -0.02, 0.3, 0, 0, 0],
  at(1, REST_BAT),
];
/** One hand, light: a flat forehand from back by the shoulder across the front. */
const ARM_LIGHT: Keys = [
  at(0, REST_ARM),
  [0.2, -0.08, 1.4, 0.6, -0.6, 0.5, 0.6, -0.5, -0.04, 0.02, 0.05, 0.3, 0.32, 1.3, -0.12],
  [0.28, -0.12, 1.45, 0.62, -0.7, 0.45, 0.55, -0.65, -0.06, 0.03, 0.07, 0.35, 0.36, 1.32, -0.08],
  [0.38, 0.2, 1.35, 0.52, -0.1, 0.1, 1, -0.3, 0.02, 0.04, 0, 0.5, 0.2, 1.2, -0.3],
  [0.46, 0.5, 1.3, 0.12, 1, 0, -0.1, 0.15, 0.07, 0.05, -0.07, 0.55, 0, 1.1, -0.4],
  [0.54, 0.42, 1.28, -0.25, 0.3, 0, -1, 0.45, 0.08, 0.05, -0.09, 0.55, -0.1, 1.05, -0.42],
  [0.66, 0.2, 1.2, -0.42, -0.3, -0.2, -0.95, 0.6, 0.05, 0.03, -0.05, 0.45, -0.08, 1.05, -0.4],
  [0.84, 0.15, 1.05, 0.1, 0.5, -0.6, 0, 0.2, 0.02, 0.01, 0, 0.2, 0.05, 0.95, -0.38],
  at(1, REST_ARM),
];
/** One hand, heavy: raised high behind the head, the off hand up beside it to load the blow, and
 *  chopped down across the front as the off hand pulls away. */
const ARM_HEAVY: Keys = [
  at(0, REST_ARM),
  [0.2, -0.06, 1.82, 0.38, -0.5, 0.85, 0.15, -0.6, -0.08, 0.02, 0.12, 0.3, 0.02, 1.74, 0.12],
  [0.28, -0.12, 1.9, 0.34, -0.75, 0.65, 0.1, -0.8, -0.11, 0.03, 0.18, 0.35, -0.04, 1.8, 0.1],
  [0.38, 0.18, 1.75, 0.3, 0.4, 0.9, 0, -0.25, 0.02, 0.05, 0.02, 0.7, 0.2, 1.2, -0.3],
  [0.46, 0.5, 1.35, 0.12, 1, -0.25, -0.1, 0.2, 0.14, 0.1, -0.18, 0.85, -0.02, 1.08, -0.42],
  [0.54, 0.45, 1, -0.1, 0.5, -0.85, -0.2, 0.4, 0.16, 0.12, -0.24, 0.85, -0.1, 1.05, -0.42],
  [0.68, 0.3, 0.85, -0.3, 0.2, -0.9, -0.4, 0.5, 0.12, 0.08, -0.16, 0.7, -0.08, 1.05, -0.4],
  [0.84, 0.15, 0.95, 0.12, 0.4, -0.8, 0, 0.2, 0.04, 0.02, -0.03, 0.3, 0.03, 0.95, -0.38],
  at(1, REST_ARM),
];
/** A short blade: drawn back to the hip, then driven straight in. */
const STAB_LIGHT: Keys = [
  at(0, REST_STAB),
  [0.28, 0.02, 1.12, 0.4, 0.95, -0.2, 0, -0.3, -0.05, 0.02, 0.04, 0.3, 0.32, 1.28, -0.1],
  [0.4, 0.4, 1.25, 0.22, 1, -0.05, -0.08, 0.1, 0.06, 0.04, -0.06, 0.55, 0.05, 1.15, -0.38],
  [0.48, 0.62, 1.3, 0.12, 1, 0.02, -0.12, 0.35, 0.1, 0.05, -0.1, 0.6, -0.05, 1.1, -0.4],
  [0.62, 0.55, 1.28, 0.14, 1, 0, -0.12, 0.3, 0.08, 0.04, -0.08, 0.55, -0.05, 1.1, -0.4],
  [0.84, 0.2, 1.05, 0.3, 0.95, -0.3, 0, 0.1, 0.02, 0.01, 0, 0.2, 0.03, 0.95, -0.38],
  at(1, REST_STAB),
];
const STAB_HEAVY: Keys = [
  at(0, REST_STAB),
  [0.28, -0.08, 1.15, 0.42, 0.95, -0.2, 0, -0.5, -0.08, 0.03, 0.08, 0.35, 0.34, 1.3, -0.08],
  [0.4, 0.45, 1.22, 0.2, 1, -0.05, -0.08, 0.15, 0.1, 0.07, -0.1, 0.8, 0.05, 1.15, -0.38],
  [0.48, 0.7, 1.25, 0.1, 1, 0, -0.12, 0.4, 0.16, 0.1, -0.16, 0.9, -0.05, 1.1, -0.4],
  [0.62, 0.62, 1.25, 0.12, 1, 0, -0.12, 0.35, 0.14, 0.09, -0.14, 0.85, -0.05, 1.1, -0.4],
  [0.84, 0.22, 1.05, 0.3, 0.95, -0.3, 0, 0.1, 0.03, 0.02, -0.01, 0.25, 0.03, 0.95, -0.38],
  at(1, REST_STAB),
];

// Bare fists' row: [t, striking fist x y z, other fist x y z, body turn, weight forward, drop, lean
// back, step], for the right; a left is the same mirrored. Both come up into a guard.
const GUARD = [0.22, 1.3, 0.22, 0.22, 1.3, -0.22, 0, 0, 0, 0, 0];
/** A jab: straight out from the guard and back, the shoulder behind it. */
const JAB: Keys = [
  [0, ...GUARD],
  [0.28, 0.14, 1.32, 0.24, 0.26, 1.32, -0.2, -0.12, -0.03, 0.02, 0.02, 0.3],
  [0.44, 0.64, 1.42, 0.08, 0.18, 1.3, -0.22, 0.32, 0.06, 0.03, -0.06, 0.45],
  [0.56, 0.6, 1.42, 0.09, 0.18, 1.3, -0.22, 0.3, 0.06, 0.03, -0.06, 0.45],
  [0.8, 0.3, 1.33, 0.2, 0.22, 1.3, -0.22, 0.08, 0.02, 0.01, 0, 0.25],
  [1, ...GUARD],
];
/** A hook: drawn wide, the whole body turning through it and across. */
const HOOK: Keys = [
  [0, ...GUARD],
  [0.28, 0, 1.38, 0.46, 0.28, 1.34, -0.16, -0.45, -0.07, 0.04, 0.08, 0.35],
  [0.4, 0.32, 1.4, 0.38, 0.22, 1.32, -0.2, -0.1, 0.03, 0.05, -0.04, 0.6],
  [0.48, 0.6, 1.38, 0.05, 0.15, 1.3, -0.24, 0.45, 0.1, 0.07, -0.12, 0.7],
  [0.58, 0.48, 1.36, -0.2, 0.15, 1.3, -0.24, 0.65, 0.11, 0.07, -0.12, 0.7],
  [0.8, 0.3, 1.33, 0.15, 0.2, 1.3, -0.22, 0.2, 0.04, 0.02, -0.02, 0.3],
  [1, ...GUARD],
];

const KEYS: Partial<Record<HoldInfo['grip'], [Keys, Keys]>> = { bat: [BAT_LIGHT, BAT_HEAVY], blade: [ARM_LIGHT, ARM_HEAVY], stab: [STAB_LIGHT, STAB_HEAVY] };

const row: number[] = [], tmp: number[] = [];
/** The body's part of the last blow sampled: weight forward, drop, lean back, step (life size). */
const body = { shift: 0, drop: 0, lean: 0, step: 0, free: false };
const free = new THREE.Vector3(), d = new THREE.Vector3(), basis = new THREE.Matrix4(), side = new THREE.Vector3(), upv = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);
const inv = new THREE.Quaternion(), hand = new THREE.Vector3(), other = new THREE.Vector3();

/** Turns the weapon (+x along it) to point along `dir`, kept upright. */
function point(dir: THREE.Vector3, out: THREE.Quaternion): void {
  const n = dir.normalize();
  side.crossVectors(n, Math.abs(n.y) > 0.95 ? X : Y).normalize();
  upv.crossVectors(side, n);
  out.setFromRotationMatrix(basis.makeBasis(n, upv, side));
}

/** A held weapon's pose `u` through its blow, `heavy` of the way to a heavy one (0..1), into `out`;
 *  null for ways of holding with no swing of their own here (a throw's in weaponPose.ts). */
export function blowPose(h: HoldInfo, u: number, heavy: number, out: Pose): Pose | null {
  const keys = KEYS[h.grip];
  if (!keys) return null;
  mixKeys(keys[0], keys[1], u, heavy, row, tmp);
  out.g.set(row[0], row[1], row[2]);
  point(d.set(row[3], row[4], row[5]), out.q);
  out.yaw = row[6];
  out.left = !!h.support;
  body.shift = row[7]; body.drop = row[8]; body.lean = row[9]; body.step = row[10];
  body.free = !h.support;
  free.set(row[11], row[12], row[13]);
  return out;
}

/** Bare fists `u` through a punch (`side` -1: the left), `heavy` of the way to a hook: the arms
 *  onto it and the body turned. `scale`: the figure's draw scale. */
export function punchPose(v: PedView, u: number, heavy: number, side: number, scale: number): void {
  mixKeys(JAB, HOOK, u, heavy, row, tmp);
  const m = side < 0 ? -1 : 1;
  v.body.rotation.y = row[6] * m;
  inv.copy(v.body.quaternion).invert();
  const on = envelope(u);
  for (const s of [1, -1]) {
    // The right fist strikes for a right (s = m), the other guards; mirrored for a left.
    const o = s === m ? 0 : 3;
    hand.set(row[o], row[o + 1], row[o + 2] * m).applyQuaternion(inv);
    toward(v, hand, on, s < 0, scale);
  }
  body.shift = row[7]; body.drop = row[8]; body.lean = row[9]; body.step = row[10];
  body.free = false;
}

/** Bare fists up guarding (Aim held: server combat/meleeGuard.ts): higher and tighter than the
 *  stance between punches, covering the chin. */
const HIGH_GUARD = [0.24, 1.52, 0.11, 0.21, 1.5, -0.12];
export function fistGuard(v: PedView, scale: number): void {
  v.body.rotation.y = -0.15;
  inv.copy(v.body.quaternion).invert();
  toward(v, hand.set(HIGH_GUARD[0], HIGH_GUARD[1], HIGH_GUARD[2]).applyQuaternion(inv), 1, false, scale);
  toward(v, hand.set(HIGH_GUARD[3], HIGH_GUARD[4], HIGH_GUARD[5]).applyQuaternion(inv), 1, true, scale);
}

/** The hand of an arm `on` of the way from where it hangs to `target` (body space, life size). */
function toward(v: PedView, target: THREE.Vector3, on: number, left: boolean, s: number): void {
  const [arm, fore, shoulder, pole] = left ? [v.armL, v.foreL, SHOULDER_L, POLE_L] : [v.armR, v.foreR, SHOULDER_R, POLE_R];
  if (on < 0.99) target.lerp(handOf(arm, fore, other, s).divideScalar(s), 1 - on);
  reach(arm, fore, shoulder, target, pole);
}

/** How far into the blow's stance the body is (0..1): set by a sixth of the way in, eased back out
 *  over the end of the recovery. */
function envelope(u: number): number {
  const k = u < 0.15 ? u / 0.15 : u > 0.8 ? (1 - u) / 0.2 : 1;
  return k * k * (3 - 2 * k);
}

/** The weight under the blow last posed (blowPose / punchPose), `u` through it, on a body already
 *  turned into it: the free hand out on guard and pulled back, the feet set (front foot stepping
 *  in, planted while the hips turn over them), sunk, shifted and leaning. `scale`: the figure's
 *  draw scale (pedMesh.ts PED_S). `side` -1: a left lead (the right foot steps in). */
export function blowBody(v: PedView, u: number, scale: number, side = 1): void {
  const b = v.body, on = envelope(u);
  if (body.free) {
    inv.copy(b.quaternion).invert();
    toward(v, hand.copy(free).applyQuaternion(inv), on, true, scale);
  }
  // Feet: the front one steps in and bends, the back one pushes off; both kept pointing ahead
  // while the hips and shoulders turn over them.
  const [front, back, frontShin, backShin] = side < 0 ? [v.legR, v.legL, v.shinR, v.shinL] : [v.legL, v.legR, v.shinL, v.shinR];
  const k = body.step;
  front.rotation.z += (0.45 * k - front.rotation.z) * on;
  back.rotation.z += (-0.35 * k - back.rotation.z) * on;
  frontShin.rotation.z += (-0.4 * k - frontShin.rotation.z) * on;
  backShin.rotation.z += (-0.3 * k - backShin.rotation.z) * on;
  v.legL.rotation.y = v.legR.rotation.y = -b.rotation.y * 0.8 * on;
  b.position.x += body.shift * scale;
  b.position.y -= body.drop * scale;
  b.rotation.z += body.lean;
}
