// How a ped holds its weapon, for each way of holding one: where the grip is, which way the weapon
// points, how far the body turns into it and whether the other hand holds it too, at rest, firing
// and throwing (a melee blow's own path is render/meleePose.ts's). Everything is in the ped's aim frame (x the way it faces, y up, z to the
// right, life size) before the body turns; pedMesh.ts carries it into the body and bends the arms.
// Raised to fire, the grips are shared/sim/gunHold.ts's: the server fires from the muzzle there.
import * as THREE from 'three';
import type { WeaponSpec } from '../../shared/packs/types';
import { HEAVY_HIP, HEAVY_UP, HEAVY_YAW, LAUNCHER, LAUNCHER_YAW, LONG_YAW, longGrip, PISTOL_HIP, PISTOL_HIP_TURN, PISTOL_SIGHT } from '../../shared/sim/gunHold';
import { SHOULDER_R } from './armIk';

/** Ways of holding: a handgun, a long gun to the shoulder, a heavy gun at the hip, a launcher on the
 *  shoulder, a long blade, a short blade, a bat in both hands, something to throw. */
export type Grip = 'pistol' | 'long' | 'hip' | 'shoulder' | 'blade' | 'stab' | 'bat' | 'throw';

export interface HoldInfo {
  grip: Grip;
  /** How far the model reaches behind the grip (the stock's butt), meters (≤ 0). */
  butt: number;
  /** Where the other hand goes in the weapon's own space, or null when it never does. */
  support: THREE.Vector3 | null;
  /** How far the point hangs below level, carried at the side (radians). */
  tilt: number;
}

/** A pose: the grip's place and the weapon's turn (aim frame), the body's turn, both hands on it?
 *  `cup`: how far the other hand has come onto it (0..1, eased after `left`: pedMesh.ts). */
export interface Pose { g: THREE.Vector3; q: THREE.Quaternion; yaw: number; left: boolean; cup?: number }

export const makePose = (): Pose => ({ g: new THREE.Vector3(), q: new THREE.Quaternion(), yaw: 0, left: false });

/** How a weapon is held, from its spec and its model's extent (`box`, meters). */
export function holdInfo(spec: WeaponSpec, box: THREE.Box3): HoldInfo {
  const len = box.isEmpty() ? spec.size : box.max.x, butt = box.isEmpty() ? 0 : Math.min(0, box.min.x);
  const along = (fallback: number, y = -0.03) => new THREE.Vector3(spec.support ?? fallback, y, 0);
  if (spec.kind === 'melee') {
    if (spec.hold === 'two') return { grip: 'bat', butt, support: along(-0.09, 0), tilt: 0 };
    return len < 0.35 ? { grip: 'stab', butt, support: null, tilt: 0.35 } : { grip: 'blade', butt, support: null, tilt: 1.2 };
  }
  if (spec.hold === 'throw') return { grip: 'throw', butt, support: null, tilt: 0.2 };
  if (spec.hold === 'one') {
    // A handgun's other hand cups the gun hand; anything longer is held by its front.
    const support = len < 0.22 && spec.support === undefined ? new THREE.Vector3(0, -0.035, -0.055) : along(len * 0.5);
    return { grip: 'pistol', butt, support, tilt: 1.25 };
  }
  if (spec.hold === 'two') return { grip: 'long', butt, support: along(THREE.MathUtils.clamp(len * 0.42, 0.12, 0.32)), tilt: 0.5 };
  return { grip: spec.shoulder ? 'shoulder' : 'hip', butt, support: along(THREE.MathUtils.clamp(len * 0.35, 0.15, 0.3), -0.04), tilt: 0.12 };
}

const v3 = new THREE.Vector3(), basis = new THREE.Matrix4(), side = new THREE.Vector3(), up = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);

/** A direction from its pitch (+ = up) and turn (+ = to the right). */
function dir(pitch: number, turn: number, out = v3): THREE.Vector3 {
  return out.set(Math.cos(pitch) * Math.cos(turn), Math.sin(pitch), Math.cos(pitch) * Math.sin(turn));
}

/** Turns the weapon (+x along it) to point along `d`, kept upright. */
function aim(d: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  const n = v3.copy(d).normalize();
  side.crossVectors(n, Math.abs(n.y) > 0.95 ? X : Y).normalize();
  up.crossVectors(side, n);
  return out.setFromRotationMatrix(basis.makeBasis(n, up, side));
}

/** Keyframes of a throw: [time 0..1, grip x y z, pointing x y z, body turn]. (Melee blows are
 *  render/meleePose.ts's.) */
type Key = readonly [number, number, number, number, number, number, number, number];
/** A throw: held cocked behind the shoulder while it's aimed, then over the top and through. */
const THROW: Key[] = [
  [0, -0.18, 1.72, 0.4, -0.3, 1, 0, -0.45],         // cocked behind the shoulder
  [0.15, -0.18, 1.72, 0.4, -0.3, 1, 0, -0.45],
  [0.45, 0.42, 1.68, 0.12, 1, 0.4, 0, 0.25],        // over the top, letting go
  [0.8, 0.45, 1.05, -0.05, 0.6, -0.8, 0, 0.35],     // followed through low
  [1, 0.45, 1.05, -0.05, 0.6, -0.8, 0, 0.35],
];
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), da = new THREE.Vector3(), db = new THREE.Vector3();

function sample(keys: Key[], u: number, out: Pose): Pose {
  let i = 0;
  while (i < keys.length - 2 && u > keys[i + 1][0]) i++;
  const a = keys[i], b = keys[i + 1];
  const t = THREE.MathUtils.smoothstep(u, a[0], b[0]);
  out.g.set(a[1], a[2], a[3]).lerp(da.set(b[1], b[2], b[3]), t);
  aim(da.set(a[4], a[5], a[6]), qa);
  aim(db.set(b[4], b[5], b[6]), qb);
  out.q.slerpQuaternions(qa, qb, t);
  out.yaw = a[7] + (b[7] - a[7]) * t;
  return out;
}

/** The pose for this frame. `firing`: aiming or firing, so guns come up (long guns to the
 *  shoulder); `sight`: aiming down the sights (Aim held), the only time a handgun takes both hands;
 *  `swing`: the right arm's stride swing (radians, + forward); `blow`: how far through a throw
 *  (0..1), or null. */
export function weaponPose(h: HoldInfo, firing: boolean, swing: number, blow: number | null, out: Pose, sight = firing): Pose {
  out.left = !!h.support;
  switch (h.grip) {
    case 'long': {
      // Carried at the low ready: both hands on it across the body, the muzzle down and to the
      // left, at nobody; aimed or fired, the butt in the shoulder and the body bladed into it.
      if (!firing) { out.yaw = -0.3; out.g.set(0.25, 1.2, 0.12); aim(dir(-0.45, -0.55), out.q); return out; }
      out.yaw = LONG_YAW;
      out.g.set(...longGrip(h.butt));
      aim(dir(0, 0), out.q);
      return out;
    }
    case 'pistol':
      // Aimed: up in both hands, in front of the face. Fired from the hip: the gun arm out straight
      // from its shoulder, the other hand left at the side.
      if (sight) { out.g.set(...PISTOL_SIGHT); out.yaw = -0.1; aim(dir(0, 0), out.q); return out; }
      if (firing) { out.left = false; out.g.set(...PISTOL_HIP); out.yaw = -0.05; aim(dir(0, PISTOL_HIP_TURN), out.q); return out; }
      // Carried: hanging in the gun hand at the side, muzzle down, the arm swinging as you walk.
      out.left = false;
      break;
    case 'hip':
      // A heavy gun at the hip, its muzzle well down while it's carried.
      out.yaw = HEAVY_YAW; out.g.set(...HEAVY_HIP);
      aim(dir(firing ? HEAVY_UP : -0.4, 0), out.q);
      return out;
    case 'shoulder':
      out.yaw = LAUNCHER_YAW; out.g.set(...LAUNCHER);
      aim(dir(firing ? 0 : h.tilt, 0), out.q);
      return out;
    case 'bat':
      // Guarding (Aim held: server combat/meleeGuard.ts): up across the front in both hands.
      if (sight) { out.yaw = -0.1; out.g.set(0.32, 1.38, 0.1); aim(da.set(0.15, 0.6, -0.8), out.q); return out; }
      // Resting on the right shoulder, hands stacked low in front of the chest.
      out.yaw = -0.15; out.g.set(0.26, 1.18, 0.12);
      aim(da.set(-0.62, 0.72, 0.3), out.q);
      return out;
    case 'blade':
      // Guarding: raised in front, slanting up across the body.
      if (sight) { out.left = false; out.yaw = -0.15; out.g.set(0.3, 1.35, 0.25); aim(da.set(0.25, 0.85, -0.45), out.q); return out; }
      break;
    case 'stab':
      // Guarding: held out low in front, point first.
      if (sight) { out.left = false; out.yaw = -0.2; out.g.set(0.3, 1.2, 0.2); aim(da.set(1, 0.15, -0.1), out.q); return out; }
      break;
    case 'throw':
      // Aiming it (the trigger held: the server's aim flag), wound up; thrown, the arm comes through.
      if (blow !== null) { out.left = false; return sample(THROW, blow, out); }
      if (firing) { out.left = false; return sample(THROW, 0, out); }
      break;
  }
  // In the hand at the side, swinging with the stride.
  out.yaw = 0;
  out.g.copy(SHOULDER_R).add(da.set(Math.sin(swing) * 0.6 + 0.03, -Math.cos(swing) * 0.6 + 0.03, 0.02));
  aim(dir(swing * 0.8 - h.tilt, 0), out.q);
  return out;
}
