// Where a gun is held up to fire, and so where its muzzle is: the grip's place for each way of holding
// one, and how far a gun's muzzle sits ahead of its grip. The client holds the gun there
// (render/weaponPose.ts) and the server fires from its muzzle (combat/fire.ts), the crosshair taking
// the same line (game/freeAim.ts), so a shot leaves the barrel that's drawn. The aim frame: x the way
// they face, y up from the feet, z to their right; meters, life size.
import type { WeaponSpec } from '../packs/types';

export type Vec3 = readonly [number, number, number];

/** The right shoulder (render/armIk.ts hangs the arm from it). */
export const SHOULDER_R: Vec3 = [0, 1.47, 0.34];
/** A handgun aimed down the sights: up in both hands in front of the face. */
export const PISTOL_SIGHT: Vec3 = [0.5, 1.4, 0.08];
/** A handgun fired from the hip: the gun arm out straight from its shoulder, turned in this much (rad). */
export const PISTOL_HIP: Vec3 = [0.6, 1.42, 0.26];
export const PISTOL_HIP_TURN = 0.02;
/** A long gun fired: the body bladed into it this far (rad, - turns the front to the right), the
 *  grip this far from the shoulder (as turned) before the butt goes into it. */
export const LONG_YAW = -0.55;
export const LONG_CHEEK: Vec3 = [0.07, -0.03, -0.12];
/** A heavy gun at the hip, the body turned this far, its muzzle tipped up this much fired. */
export const HEAVY_HIP: Vec3 = [0.26, 1.12, 0.14];
export const HEAVY_YAW = -0.6, HEAVY_UP = 0.02;
/** A launcher on the shoulder, the body turned this far. */
export const LAUNCHER: Vec3 = [0.1, 1.55, 0.27];
export const LAUNCHER_YAW = -0.3;

/** A gun's muzzle ahead of its grip, its butt behind it and its bore below it, by its size: what
 *  the models measure (render/pedMesh.ts reads the real one off the drawn model). */
const TIP = 0.7, BUTT = 0.55, BORE = -0.03;

/** How far a gun's muzzle sits ahead of its grip (m, life size). */
export const gunTip = (spec: WeaponSpec): number => spec.size * TIP;

/** Where the grip of a long gun fired sits, its butt `butt` m behind the grip (≤ 0). */
export function longGrip(butt: number): Vec3 {
  const c = Math.cos(LONG_YAW), s = Math.sin(LONG_YAW), [x, y, z] = SHOULDER_R;
  return [x * c + z * s + LONG_CHEEK[0] - butt, y + LONG_CHEEK[1], -x * s + z * c + LONG_CHEEK[2]];
}

export interface MuzzleOffset { fwd: number; up: number; right: number }

/** The muzzle of a gun raised to fire, in the aim frame. `sight`: aimed down the sights (Aim held,
 *  or anyone not a player firing: server systems/snapshot.ts PF.sight), which only changes a handgun. */
export function raisedMuzzle(spec: WeaponSpec, sight: boolean): MuzzleOffset {
  const tip = spec.size * TIP;
  if (spec.hold === 'one') {
    const [x, y, z] = sight ? PISTOL_SIGHT : PISTOL_HIP;
    return { fwd: x + tip, up: y + BORE, right: z + (sight ? 0 : PISTOL_HIP_TURN * tip) };
  }
  if (spec.hold === 'two') {
    const [x, y, z] = longGrip(-BUTT * spec.size);
    return { fwd: x + tip, up: y + BORE, right: z };
  }
  if (spec.shoulder) return { fwd: LAUNCHER[0] + tip, up: LAUNCHER[1] + BORE, right: LAUNCHER[2] };
  return { fwd: HEAVY_HIP[0] + tip, up: HEAVY_HIP[1] + BORE + HEAVY_UP * tip, right: HEAVY_HIP[2] };
}

/** Does a weapon fire from its muzzle (a gun, a launcher, a flamethrower), rather than a swing or a throw? */
export const hasMuzzle = (spec: WeaponSpec): boolean => spec.kind !== 'melee' && spec.kind !== 'thrown' && spec.hold !== 'throw' && spec.hold !== 'fist';

/** Where that muzzle is for someone standing at (x, y), `alt` up, aiming along `yaw` (rad): x, y and
 *  its height over their floor. */
export function muzzleAt(spec: WeaponSpec, sight: boolean, x: number, y: number, alt: number, yaw: number): { x: number; y: number; z: number } {
  const m = raisedMuzzle(spec, sight), c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: x + c * m.fwd - s * m.right, y: y + s * m.fwd + c * m.right, z: alt + m.up };
}
