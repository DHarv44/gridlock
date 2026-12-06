// Leaning out of a vehicle to shoot. A passenger aiming or firing a hand gun sits up on the window's
// sill on the side they aim at, the upper body and the gun outside (across the seat from the far one;
// the driver's window they can't get to, so they sit up on their own window's frame and fire over
// the roof); aimed round past REAR they kneel up in the seat, turned to face the back window, and
// don't climb out. Never the driver, who keeps
// a hand on the wheel (shared/sim/firingArc.ts), nor anyone astride a bike or a horse or up in an
// aircraft. Shared: the server fires from the gun out there (combat/fire.ts) and every client draws
// them out there (render/leanOut.ts), from the same seat and sill.
import { angleDiff } from '../math';
import type { VehicleSpec } from '../packs';
import { astride, flies } from './kinds';

/** Aimed further round than this from the heading (rad), out of the back window. */
export const REAR = 2.3;
/** Over this tall (m) it's a cab-over (a bus, a truck): the driver sits at the front (game/carEye.ts). */
const CAB_OVER = 2.6;
/** Someone seated is drawn this tall (life size 1); their hips to their shoulders and the shoulders' height off the hips. */
export const SEATED_S = 0.9;
const SHOULDER_UP = 0.61 * SEATED_S;
/** How far (rad) the upper body tips out of a side window, and up toward a back one. */
export const TILT_SIDE = 0.35, TILT_BACK = 0.15;
/** Kneeling up in the seat raises the hips this far (m); sitting up on the window's frame to fire
 *  over the roof, this far over the sill. */
export const KNEEL = 0.28;
const OVER = 0.3;

export interface SeatPoint { x: number; y: number; z: number }

/** Does someone in `seat` lean out to shoot? */
export const leansOut = (spec: VehicleSpec, seat: number): boolean => seat > 0 && !astride(spec) && !flies(spec);

/** Which way, for an aim `aim` in a vehicle heading `heading`: the right window (1), the left (-1),
 *  or the back (0). */
export function leanSide(heading: number, aim: number): 1 | -1 | 0 {
  const d = angleDiff(heading, aim);
  return Math.abs(d) > REAR ? 0 : d > 0 ? 1 : -1;
}

/** Where someone in `seat` sits: meters from the vehicle's middle, x forward, y to the driver's
 *  right, z the hips off the ground. On a saddle where there is one; else beside the driver (left-hand
 *  drive) and in rows behind, as game/carEye.ts seats your eyes. */
export function seatHips(spec: VehicleSpec, seat: number): SeatPoint {
  const s = spec.saddles?.[seat];
  if (s) return { x: s.x, y: s.y ?? 0, z: s.z };
  const { length: l, width: w, height: h } = spec;
  const cab = h > CAB_OVER, tail = -l / 2 + 0.7;
  const x = cab ? l / 2 - 1.15 : -0.04 * l, y = (cab ? 0.3 : 0.22) * w, z = cab ? h * 0.74 - 0.75 : h * 0.76 - 0.65;
  if (seat <= 0) return { x, y: -y, z };
  if (spec.seats > 6) {
    const i = seat - 1, k = i % 4, row = Math.floor(i / 4), half = w / 2 - 0.32;
    return { x: Math.max(tail, x - 1.6 - row * 0.82), y: [-half, -half + 0.42, half - 0.42, half][k], z: z - 0.7 };
  }
  if (seat === 1) return { x, y, z };
  return { x: Math.max(tail, x - 0.85 * Math.floor(seat / 2)), y: seat % 2 ? y : -y, z };
}

/** The window's sill on `side` (1 right, -1 left): sitting on it, the hips are here. */
function sill(spec: VehicleSpec, seat: SeatPoint, side: 1 | -1): SeatPoint {
  const h = spec.height;
  return { x: seat.x, y: side * (spec.width / 2 - 0.04), z: spec.openTop ? seat.z + 0.12 : h > CAB_OVER ? h * 0.55 : h * 0.6 };
}

/** Is the window on `side` the driver's, beside this passenger? Then they can't get to it: they sit
 *  up on their own window's frame instead and fire over the roof. */
function driverThatSide(spec: VehicleSpec, seatNo: number, side: 1 | -1): boolean {
  const d = seatHips(spec, 0), s = seatHips(spec, seatNo);
  return Math.abs(d.x - s.x) < 0.5 && Math.sign(d.y) === side && Math.sign(s.y) === -side;
}

/** The hips leaned out `k` of the way (0 seated, 1 out) for `side`: on that window's sill, or up
 *  on their own window's frame to fire over the roof when that window's the driver's, or kneeling. */
export function leanHips(spec: VehicleSpec, seatNo: number, side: 1 | -1 | 0, k: number): SeatPoint {
  const seat = seatHips(spec, seatNo);
  const over = side !== 0 && driverThatSide(spec, seatNo, side);
  const to = side === 0 ? { x: seat.x - 0.15, y: seat.y, z: seat.z + KNEEL }
    : over ? { ...sill(spec, seat, side === 1 ? -1 : 1), z: sill(spec, seat, side).z + OVER } : sill(spec, seat, side);
  return { x: seat.x + (to.x - seat.x) * k, y: seat.y + (to.y - seat.y) * k, z: seat.z + (to.z - seat.z) * k };
}

/** Where a gun reaching `reach` m past the shoulder fires from, leaned right out (world meters, z
 *  off the ground under the vehicle's `alt`): what the server fires from. */
export function leanMuzzle(spec: VehicleSpec, seatNo: number, x: number, y: number, alt: number, heading: number, aim: number, reach: number): { x: number; y: number; z: number } {
  const side = leanSide(heading, aim), hips = leanHips(spec, seatNo, side, 1);
  const tilt = side === 0 ? TILT_BACK : TILT_SIDE, out = Math.sin(tilt) * SHOULDER_UP;
  // The shoulders tipped out past the sill (or up toward the back window), then the gun along the aim.
  const lx = hips.x - (side === 0 ? out : 0), ly = hips.y + side * out;
  const c = Math.cos(heading), s = Math.sin(heading);
  return {
    x: x + lx * c - ly * s + Math.cos(aim) * reach,
    y: y + lx * s + ly * c + Math.sin(aim) * reach,
    z: alt + hips.z + Math.cos(tilt) * SHOULDER_UP - 0.08,
  };
}
