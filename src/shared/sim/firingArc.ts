// Shooting a hand weapon from a vehicle: which guns, and how far round from straight ahead. The
// driver has one hand on the wheel: a one-handed gun made for a car window (`driveBy`; astride, any
// `driveBy` gun), out of a closed car's
// windows not behind him (RULES.windowArc), riding open (astride a bike or horse, an open-top, a
// wagon bench) twisted round further (RULES.openArc). A passenger has both hands free: a long gun
// too, and any way round, out of the back window as well. Aircraft guns and turrets have their own
// limits (combat/fire.ts). Shared, so the server refuses what the client won't send, and the
// crosshair shows when a shot can't be taken.
import { angleDiff } from '../math';
import { RULES, type VehicleSpec, type WeaponSpec } from '../packs';
import { astride } from './kinds';

/** At the wheel of something sat in (a car, a truck, a wagon's bench; not astride a bike or a
 *  horse, who shoot off the bars or drop the reins), one hand stays on the wheel: one-handed weapons
 *  only (server combat/driverGun.ts swaps a long gun out as you get in). */
export const oneHandOnly = (spec: VehicleSpec, seat: number): boolean => seat === 0 && !astride(spec);

/** Takes both hands: a long gun, a heavy one, a bat. */
export const twoHanded = (w: WeaponSpec): boolean => w.hold === 'two' || w.hold === 'heavy';

/** Can someone in seat `seat` (0 the driver's) of `spec` fire this from it? */
export const firesFromSeat = (w: WeaponSpec, seat: number, spec: VehicleSpec): boolean =>
  (!!w.driveBy && !(oneHandOnly(spec, seat) && twoHanded(w))) || (seat > 0 && w.hold === 'two' && !w.vehicleOnly);

/** Radians either side of the vehicle's heading a rider can fire a hand weapon. */
export const firingArc = (spec: VehicleSpec, passenger = false): number =>
  passenger ? Math.PI : spec.openTop || astride(spec) ? RULES.openArc : RULES.windowArc;

/** Can a rider aiming at `aim` fire from a vehicle heading `heading`? */
export const canFireFrom = (spec: VehicleSpec, heading: number, aim: number, passenger = false): boolean =>
  Math.abs(angleDiff(heading, aim)) <= firingArc(spec, passenger);

/** `aim` held inside the arc (its nearer edge when it's outside). */
export function withinArc(spec: VehicleSpec, heading: number, aim: number, passenger = false): number {
  const arc = firingArc(spec, passenger), d = angleDiff(heading, aim);
  return Math.abs(d) <= arc ? aim : heading + Math.sign(d) * arc;
}
