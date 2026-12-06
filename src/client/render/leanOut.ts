// A passenger leaning out of a vehicle to shoot (where: shared/sim/leanOut.ts). They kneel up on the
// seat, the hips on the window's sill on the side they aim at, tipped out, with the gun out with them:
// a handgun at arm's length in one hand, a long gun to the shoulder. Aimed around to the back, they kneel up in the seat
// and turn to face the back window. They slide out and back in over a moment. The driver keeps a hand
// on the wheel and puts the other arm out of their window with the gun. Blocky, like everyone
// (render/pedMesh.ts).
import * as THREE from 'three';
import type { VehicleSpec } from '../../shared/packs';
import { armHand, driverSide, leanHips, leanSide, SEATED_S, seatHips, TILT_ACROSS, TILT_BACK, TILT_SIDE } from '../../shared/sim/leanOut';
import { angleDiff } from '../../shared/math';
import { bedSpot } from '../../shared/sim/truckBed';
import { POLE_L, POLE_R, reach, relax, SHOULDER_L, SHOULDER_R } from './armIk';
import { HIP_H, PED_S, place, type PedView } from './pedMesh';
import { makePose, weaponPose } from './weaponPose';

/** How quickly they slide out and back in (1/s), and the gun comes around onto the aim. */
const SLIDE = 9, AIM_RATE = 20;
/** Seated, the thighs out ahead and the shins bent down (rad): the feet in the footwell, not
 *  through the car's floor. */
const SEATED_THIGH = 1.6, SEATED_SHIN = -0.5;

const Y = new THREE.Vector3(0, 1, 0);
const TARGET = makePose(), SHOWN = makePose();
const outward = new THREE.Vector3(), axis = new THREE.Vector3(), hip = new THREE.Vector3(), shoulder = new THREE.Vector3(), moved = new THREE.Vector3();
const tilt = new THREE.Quaternion(), yawQ = new THREE.Quaternion(), rootQ = new THREE.Quaternion();

/** Each frame for a passenger in `seat` of `spec` (`v.root` a child of the vehicle's root, drawn at
 *  scale `k`) with a gun: `out` aiming or just fired, `rel` their aim against the vehicle's heading
 *  (rad, + to the right). False once they're back in the seat (in a closed car, not drawn; in a
 *  pickup's bed, drawn sitting again: render/seated.ts). */
export function leanPed(v: PedView, spec: VehicleSpec, seat: number, rel: number, out: boolean, k: number, dt: number): boolean {
  const was = v.leanK ?? 0;
  const t = v.leanK = was + ((out ? 1 : 0) - was) * Math.min(1, dt * SLIDE);
  if (!out && t < 0.03) { v.leanK = 0; return false; }
  // The window they're at stays theirs till they're back in.
  if (out || v.leanSide === undefined) v.leanSide = leanSide(0, rel);
  const side = v.leanSide;
  // Turned from the way the seat faces (ahead, or across a pickup's bed) to the aim.
  const facing = bedSpot(spec, seat)?.facing ?? 0;
  const yaw = facing + angleDiff(facing, rel) * t;
  v.deadT = 0;
  // Kneeling on the seat, the legs folded under and kept inside (turned to a side window, the knees
  // just in from the door); from sitting, the legs out ahead in the footwell, under the car's floor.
  const thigh = side === 0 ? 0.2 : SEATED_THIGH + (-0.15 - SEATED_THIGH) * t;
  const shin = side === 0 ? -1.9 : SEATED_SHIN + (-1.75 - SEATED_SHIN) * t;
  v.legL.rotation.set(-0.12, 0, thigh); v.legR.rotation.set(0.12, 0, thigh);
  v.shinL.rotation.set(0, 0, shin); v.shinR.rotation.set(0, 0, shin);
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

/** Where the driver's other hand holds the wheel (life size, their own space: x forward, y up, z right). */
const WHEEL = new THREE.Vector3(0.5, 1.15, 0.1);
const X = new THREE.Vector3(1, 0, 0);
const hand = new THREE.Vector3(), handAt = new THREE.Vector3(), pivot = new THREE.Vector3();
const aimQ = new THREE.Quaternion(), carried = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -0.9);
const leanQ = new THREE.Quaternion(), unlean = new THREE.Quaternion();

/** A point in the driver's own space into their body's, leaned over about the hips (`pivot`, `unlean`). */
const toBody = (p: THREE.Vector3): THREE.Vector3 => p.sub(pivot).applyQuaternion(unlean);

/** Each frame for the driver of `spec` with a gun (`v.root` a child of the vehicle's root at scale
 *  `k`): `out` aiming or just fired, `rel` the aim against the heading (rad, + to the right). One hand
 *  on the wheel; the other arm comes out of their window, the gun in it turned to the aim; `across`
 *  (aimed over to the far side: shared/sim/leanOut.ts armAcross), the hands swap, the near one on the
 *  wheel and the gun arm across the passenger's seat, leaning over that way. False once it's back in
 *  (a closed car's driver is drawn in the seat then: render/seated.ts). */
export function armOutPed(v: PedView, spec: VehicleSpec, rel: number, out: boolean, k: number, dt: number, across = false): boolean {
  const was = v.leanK ?? 0;
  const t = v.leanK = was + ((out ? 1 : 0) - was) * Math.min(1, dt * SLIDE);
  if (!out && t < 0.03) { v.leanK = 0; return false; }
  v.deadT = 0;
  const seat = seatHips(spec, 0), rootY = seat.z - HIP_H * k, side = driverSide(spec);
  v.root.quaternion.identity();
  v.root.position.set(seat.x, rootY, seat.y);
  // Reaching across, leaned over toward the passenger's seat about the hips (they stay on the seat).
  leanQ.setFromAxisAngle(X, across ? -side * TILT_ACROSS * t : 0);
  unlean.copy(leanQ).invert();
  pivot.set(0, HIP_H / PED_S, 0);
  pivot.sub(hand.copy(pivot).applyQuaternion(leanQ));
  v.body.position.copy(pivot).multiplyScalar(PED_S);
  v.body.quaternion.copy(leanQ);
  // The legs out ahead into the footwell (bent at the knee, the feet stay under the car's floor).
  v.legL.rotation.set(-0.12, 0, SEATED_THIGH); v.legR.rotation.set(0.12, 0, SEATED_THIGH);
  v.shinL.rotation.set(0, 0, SEATED_SHIN); v.shinR.rotation.set(0, 0, SEATED_SHIN);
  relax(v.armL, v.foreL); relax(v.armR, v.foreR);
  // A hand on the wheel (the right, in a left-hand drive), the other out of the window; across, the
  // other way about.
  const wheelHand = (side < 0) !== across;
  hand.copy(WHEEL); if (!wheelHand) hand.z = -hand.z;
  toBody(hand);
  if (wheelHand) reach(v.armR, v.foreR, SHOULDER_R, hand, POLE_R); else reach(v.armL, v.foreL, SHOULDER_L, hand, POLE_L);
  const h = armHand(spec, t, across);
  handAt.set((h.x - seat.x) / SEATED_S, (h.z - rootY) / SEATED_S, (h.y - seat.y) / SEATED_S);
  toBody(handAt);
  if (wheelHand) reach(v.armL, v.foreL, SHOULDER_L, handAt, POLE_L); else reach(v.armR, v.foreR, SHOULDER_R, handAt, POLE_R);
  // The gun in that hand, turned to the aim once out (carried muzzle down coming in and out).
  aimQ.setFromAxisAngle(Y, -rel).slerp(carried, 1 - t);
  v.gun.position.copy(handAt).multiplyScalar(PED_S);
  v.gun.quaternion.multiplyQuaternions(unlean, aimQ); // (level to the world, however they lean)
  return true;
}
