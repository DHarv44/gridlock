// A passenger leaning out of a vehicle to shoot (where: shared/sim/leanOut.ts). They sit up on the
// window's sill on the side they aim at, tipped out, with the gun out with them: a handgun at arm's
// length in one hand, a long gun to the shoulder. Aimed round to the back, they kneel up in the seat
// and turn to face the back window. They slide out and back in over a moment. Blocky, like everyone
// (render/pedMesh.ts).
import * as THREE from 'three';
import type { VehicleSpec } from '../../shared/packs';
import { leanHips, leanSide, TILT_BACK, TILT_SIDE } from '../../shared/sim/leanOut';
import { relax, SHOULDER_R } from './armIk';
import { HIP_H, place, type PedView } from './pedMesh';
import { makePose, weaponPose } from './weaponPose';

/** How quickly they slide out and back in (1/s), and the gun comes round onto the aim. */
const SLIDE = 9, AIM_RATE = 20;

const Y = new THREE.Vector3(0, 1, 0);
const TARGET = makePose(), SHOWN = makePose();
const outward = new THREE.Vector3(), axis = new THREE.Vector3(), hip = new THREE.Vector3(), shoulder = new THREE.Vector3(), moved = new THREE.Vector3();
const tilt = new THREE.Quaternion(), yawQ = new THREE.Quaternion(), rootQ = new THREE.Quaternion();

/** Each frame for a passenger in `seat` of `spec` (`v.root` a child of the vehicle's root, drawn at
 *  scale `k`) with a gun: `out` aiming or just fired, `rel` their aim against the vehicle's heading
 *  (rad, + to the right). False once they're back in the seat (in a closed car, not drawn). */
export function leanPed(v: PedView, spec: VehicleSpec, seat: number, rel: number, out: boolean, k: number, dt: number): boolean {
  const was = v.leanK ?? 0;
  const t = v.leanK = was + ((out ? 1 : 0) - was) * Math.min(1, dt * SLIDE);
  if (!out && t < 0.03) { v.leanK = 0; return false; }
  // The window they're at stays theirs till they're back in.
  if (out || v.leanSide === undefined) v.leanSide = leanSide(0, rel);
  const side = v.leanSide;
  const yaw = rel * t;
  v.deadT = 0;
  // Seated, the knees up (kneeling, they fold under); the hands off the lap.
  v.legL.rotation.set(-0.12, 0, side === 0 ? 0.2 : 1.3);
  v.legR.rotation.set(0.12, 0, side === 0 ? 0.2 : 1.3);
  v.shinL.rotation.set(0, 0, side === 0 ? -1.9 : -1.25);
  v.shinR.rotation.set(0, 0, side === 0 ? -1.9 : -1.25);
  relax(v.armL, v.foreL); relax(v.armR, v.foreR);
  v.armL.rotation.set(0.2, 0, 0.5);
  // Tipped out of the window (or up toward the back one), about the hips, in the turned body's frame.
  if (side === 0) outward.set(-1, 0, 0); else outward.set(0, 0, side);
  outward.applyAxisAngle(Y, yaw);
  axis.crossVectors(Y, outward).normalize();
  tilt.setFromAxisAngle(axis, (side === 0 ? TILT_BACK : TILT_SIDE) * t);
  // The gun: up and aimed while out (a handgun one-handed, out straight), carried as they slide in.
  const h = v.hold!;
  weaponPose(h, out, 0, null, TARGET, h.grip !== 'pistol');
  const p = v.pose ??= { g: TARGET.g.clone(), q: TARGET.q.clone(), yaw: TARGET.yaw, left: TARGET.left };
  const e = 1 - Math.exp(-dt * AIM_RATE);
  p.g.lerp(TARGET.g, e); p.q.slerp(TARGET.q, e); p.yaw += (TARGET.yaw - p.yaw) * e;
  p.left = TARGET.left; p.cup = p.left ? 1 : 0;
  yawQ.setFromAxisAngle(Y, p.yaw);
  v.body.position.set(0, 0, 0);
  v.body.quaternion.multiplyQuaternions(tilt, yawQ);
  // The gun stays where the shoulder's gone, tipped out with them.
  shoulder.copy(SHOULDER_R).applyQuaternion(yawQ);
  moved.copy(shoulder).applyQuaternion(tilt).sub(shoulder);
  SHOWN.g.copy(p.g).add(moved); SHOWN.q.copy(p.q); SHOWN.yaw = p.yaw; SHOWN.left = p.left; SHOWN.cup = p.cup;
  place(v, SHOWN);
  // The hips on the seat or the sill (vehicle space: x forward, y up, z to the right).
  const at = leanHips(spec, seat, side, t);
  rootQ.setFromAxisAngle(Y, -yaw);
  v.root.quaternion.copy(rootQ);
  hip.set(0, HIP_H, 0).applyQuaternion(tilt).multiplyScalar(k).applyQuaternion(rootQ);
  v.root.position.set(at.x - hip.x, at.z - hip.y, at.y - hip.z);
  return true;
}
