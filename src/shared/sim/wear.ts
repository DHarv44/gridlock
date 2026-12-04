// How a beaten-up vehicle drives (sim/physics.ts stepVehicle). Its engine (its health) gives it less
// pull and top speed; its parts (sim/parts.ts) do the rest: flat tires lose grip and pace and a flat
// front pulls its way, worn brakes stop it late, bent steering pulls it to one side, and with both
// rear tires gone it runs on its rims. Worked out the same on the server and in the driver's
// prediction.
import { clamp } from '../math';
import { RULES } from '../packs';
import type { VehicleSpec } from '../packs/types';
import { freshParts, onRims, type Parts, tyreCondition } from './parts';
import type { Body } from './physics';

/** A vehicle's health (share of its spec's), its parts, and the side bent steering pulls it to
 *  (+1 / -1, from its id). */
export interface Wear { health: number; parts: Parts; side: number }

const FRESH = freshParts();
/** A vehicle's wear from its health, id and parts (the id picks the side a bent car pulls to, the
 *  same on the server and in the driver's prediction). */
export const wearOf = (health: number, id: number, parts: Parts = FRESH): Wear => ({ health, parts, side: id % 2 ? 1 : -1 });

const hurt = (h: number) => clamp((RULES.wearFrom - h) / RULES.wearFrom, 0, 1);
const wheeled = (spec: VehicleSpec) => spec.movement === 'wheels';

/** The spec it drives with: its engine below RULES.wearFrom, its tires and brakes, its rims. */
export function wearSpec(spec: VehicleSpec, wear: Wear): VehicleSpec {
  const e = wear.health < RULES.wearFrom ? Math.round(hurt(wear.health) * 20) : 0;
  const p = wear.parts, parts = wheeled(spec);
  const t = parts ? Math.round((1 - tyreCondition(p)) * 20) : 0;
  const br = parts ? Math.round((1 - p.brakes) * 20) : 0;
  const rims = parts && onRims(p);
  if (!e && !t && !br && !rims) return spec;
  return worn(spec, e, t, br, rims);
}

/** The pull at the wheel (share of full lock, + right): bent steering one way, a flat front its
 *  own way, and on its rims a shimmy. */
export function wearPull(spec: VehicleSpec, b: Body, wear: Wear): number {
  if (!wheeled(spec)) return wear.health < RULES.wearFrom ? wear.side * RULES.wearPull * hurt(wear.health) : 0;
  const p = wear.parts;
  let pull = wear.side * RULES.wearPull * (1 - p.steering);
  pull += (p.tyres[0] - p.tyres[1]) * RULES.flatPull;
  if (onRims(p)) pull += rimShimmy(b);
  return pull;
}

/** A spec worn `e`, `t` and `br` twentieths of the way from fine to gone in its engine, tires and
 *  brakes, maybe on its rims; cached. */
const cache = new Map<VehicleSpec, Map<number, VehicleSpec>>();
function worn(spec: VehicleSpec, e: number, t: number, br: number, rims: boolean): VehicleSpec {
  const key = ((e * 21 + t) * 21 + br) * 2 + (rims ? 1 : 0);
  let m = cache.get(spec);
  if (!m) cache.set(spec, (m = new Map()));
  let s = m.get(key);
  if (!s) {
    const lerp = (k: number, to: number) => 1 - (1 - to) * (k / 20);
    s = { ...spec,
      accel: spec.accel * lerp(e, RULES.wearPower),
      maxSpeed: spec.maxSpeed * lerp(e, RULES.wearSpeed) * lerp(t, RULES.flatSpeed),
      grip: spec.grip * lerp(t, RULES.flatGrip),
      brake: spec.brake * lerp(br, RULES.brakeLeft) };
    if (rims) s = { ...s, accel: s.accel * RIM_ACCEL, maxSpeed: s.maxSpeed * RIM_SPEED, grip: s.grip * RIM_GRIP, turnIn: RIM_TURN_IN };
    m.set(key, s);
  }
  return s;
}

/** On its rear rims: the bare wheels spin up (little pull), scrape (a crawl of a top speed) and
 *  hardly grip, so the tail steps out at the least turn. */
const RIM_ACCEL = 0.4, RIM_SPEED = 0.45, RIM_GRIP = 0.3, RIM_TURN_IN = 0.7;

/** The rims grabbing and letting go of the road: an uneven lurch at the wheel (share of full lock),
 *  one way then the other every few meters, worse with speed. Worked out from where the car is, so
 *  the server and the driver's prediction lurch alike. */
function rimShimmy(b: Body): number {
  const speed = Math.hypot(b.vx, b.vy);
  if (speed < 1) return 0;
  const p = b.x * 0.61 + b.y * 0.79;
  return (Math.sin(p * 0.9) * 0.6 + Math.sin(p * 2.3 + 1.3) * 0.4) * 0.5 * clamp(speed / 8, 0, 1);
}
