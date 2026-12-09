// Touch driving behind the car (first person and the chase view, game/steering.ts): the left thumb
// is an analog stick read from the camera, the way phone driving games read it. Pushed up is gas,
// pulled down brakes and then backs up (the physics does both from a negative throttle), and the
// push across steers. Steering follows a curve, so a thumb a little off straight barely turns the
// wheel and only a push well over turns it hard, and it eases off with speed, where a small turn
// of the wheel goes a long way. Top-down the thumb points where to go instead (game/pointDrive.ts).
import type { VehicleSpec } from '../../shared/packs/types';
import { flies } from '../../shared/sim/kinds';

/** Steering is the push across to this power: 0.3 across turns the wheel 0.1, 0.7 about half. */
const CURVE = 1.9;
/** At top speed the wheel turns at most this share of full lock. */
const AT_SPEED = 0.45;
/** Let go: brake this hard to a stop (not into reverse). */
const RELEASE_BRAKE = 0.6;

const clamp1 = (v: number) => Math.max(-1, Math.min(1, v));

/** `stick`: the thumb on screen (x right, y down; length 0..1); `vf` the vehicle's forward speed.
 *  `wheel`: x is a steering wheel's turn (game/touchWheel.ts), which steers as turned, no curve. */
export function analogDrive(stick: { x: number; y: number; wheel?: boolean }, vf: number, spec: VehicleSpec): { throttle: number; steer: number } {
  if (!stick.x && !stick.y) {
    if (flies(spec)) return { throttle: 0, steer: 0 };
    return { throttle: vf > 0.5 ? -RELEASE_BRAKE : vf < -0.5 ? RELEASE_BRAKE : 0, steer: 0 };
  }
  const fast = Math.min(1, Math.abs(vf) / Math.max(1, spec.maxSpeed));
  const across = clamp1(stick.x);
  const steer = Math.sign(across) * Math.abs(across) ** (stick.wheel ? 1 : CURVE) * (1 - (1 - AT_SPEED) * fast);
  return { throttle: clamp1(-stick.y), steer };
}
