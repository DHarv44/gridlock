// Your eyes in a vehicle (first person, game/viewMode.ts): where the driver's head is, from the
// vehicle's own `eye` when its pack gives one, else worked out from its size; and your head turning
// in there with the mouse or the right stick, held within what a neck does and drifting back to the
// road ahead once you leave it alone on the move.
import type { VehicleSpec } from '../../shared/packs';
import type { Input } from './input';
import { vehicleModel } from '../render/models';

export interface EyePoint { x: number; y: number; z: number }

/** Over this tall (m) it's a cab-over: a bus, a truck, a fire engine. The driver sits at the front. */
const CAB_OVER = 2.6;
/** A rider's eye over the saddle (m). */
const RIDER_EYE = 0.8;
/** On a motorbike the head's down over the tank, chin toward the clocks. */
const BIKE_EYE = 0.62;

/** Metres from the vehicle's middle: x forward, y to the driver's right, z off the ground. The pack's
 *  word first, then the model's own cabin (art/car.py marks it), then a guess from the size. */
export function eyePoint(spec: VehicleSpec): EyePoint {
  if (spec.eye) return spec.eye;
  const built = vehicleModel(spec.bodyModelId ?? spec.id)?.eye;
  if (built) return built;
  const s = spec.saddles?.[0];
  // Up the rider's back as they lean (forward, tucked on a sports bike; back on a chopper).
  if (s) {
    const lean = s.lean ?? 0, r = spec.movement === 'bike' ? BIKE_EYE : RIDER_EYE;
    return { x: s.x + r * Math.sin(lean) - 0.05, y: s.y ?? 0, z: s.z + r * Math.cos(lean) };
  }
  const { length: l, width: w, height: h } = spec;
  // Sitting eye height runs with the roof: about 1.0 m in a sports car, 1.15 in a saloon, 1.4 in an
  // SUV, 2.4 up in a truck cab. Left-hand drive: the driver's left of the middle.
  if (h > CAB_OVER) return { x: l / 2 - 1.15, y: -0.3 * w, z: h * 0.74 };
  return { x: -0.04 * l, y: -0.22 * w, z: h * 0.76 + 0.05 };
}

/** Where the head rests (rad, + down): a rider looks down the road over the bike's clocks; in a
 *  seat you look straight out of the windscreen. */
export function restPitch(spec: VehicleSpec): number {
  return spec.movement === 'bike' ? 0.38 : 0;
}

/** How far the head turns in a vehicle (rad): round over either shoulder, up, down at the dash. */
const TURN = 1.9, UP = 0.6, DOWN = 0.8;
/** Left alone this long (s) on the move, the head drifts back to ahead at this rate (1/s). */
const SETTLE_AFTER = 1.2, SETTLE = 2.2, MOVING = 3;

export class HeadLook {
  /** The head turned from the vehicle's heading (rad, + right) and tipped (rad, + down). */
  yaw = 0;
  pitch = 0;
  private lastYaw = 0;
  private lastPitch = 0;
  private idle = 0;
  private at = 0;

  /** Each frame in a vehicle's first person: the head after the mouse or stick (they turn
   *  `input.fpYaw`/`fpPitch`, game/input.ts), the turn taken as a change since last frame. */
  step(input: Input, speed: number, rest = 0): { yaw: number; pitch: number } {
    const now = performance.now() / 1000, dt = this.at ? Math.min(0.1, now - this.at) : 0;
    const fresh = !this.at;
    this.at = now;
    if (fresh) { this.yaw = 0; this.pitch = rest; this.lastYaw = input.fpYaw; this.lastPitch = input.fpPitch; }
    const dy = input.fpYaw - this.lastYaw, dp = input.fpPitch - this.lastPitch;
    this.lastYaw = input.fpYaw; this.lastPitch = input.fpPitch;
    this.yaw = Math.max(-TURN, Math.min(TURN, this.yaw + dy));
    this.pitch = Math.max(-UP, Math.min(DOWN, this.pitch + dp));
    this.idle = dy || dp ? 0 : this.idle + dt;
    if (this.idle > SETTLE_AFTER && speed > MOVING) {
      const k = Math.exp(-dt * SETTLE);
      this.yaw *= k; this.pitch = rest + (this.pitch - rest) * k;
    }
    return { yaw: this.yaw, pitch: this.pitch };
  }

  /** Out of the seat's view (on foot, chase, top-down): next time in, you look ahead again. */
  off(): void { this.at = 0; }
}
