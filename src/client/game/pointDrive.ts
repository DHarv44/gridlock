// Point-to-go driving for touch: the thumb points where you want to go on screen, as on foot, and
// this works out gas, brake and steering to take the vehicle there. Pointing roughly ahead drives
// and turns toward it; pointing well behind at low speed backs up that way (the tail swings toward
// the thumb); pointing behind at speed brakes first. Letting go brakes to a stop, as letting go on
// foot stops you. Aircraft never back up and just drift when let go.
import { wrapAngle } from '../../shared/math';

const DEG = Math.PI / 180;
/** Steering is full lock past this much error and in proportion below it. */
const FULL_LOCK = 32 * DEG;
/** Inside this, steering lets go so the road steer assist can line the car up with the lane. */
const STRAIGHT = 3 * DEG;
/** Pointing further behind than this, at a crawl, backs up; back under REVERSE_OFF, it drives on. */
const REVERSE_ON = 130 * DEG;
const REVERSE_OFF = 95 * DEG;
/** Forward speed (m/s) under which pointing behind backs up instead of braking. */
const CRAWL = 3;
/** Sharp turns ease off the gas so the car comes round instead of running wide. */
const SHARP = 70 * DEG;
const RELEASE_BRAKE = 0.6;

const lock = (err: number) => (Math.abs(err) < STRAIGHT ? 0 : Math.max(-1, Math.min(1, err / FULL_LOCK)));

export class PointDrive {
  private reversing = false;

  reset(): void { this.reversing = false; }

  /** `stick`: screen direction (length 0..1 = push). `heading`: the vehicle's angle; `vf` its forward speed. */
  step(stick: { x: number; y: number }, heading: number, vf: number, air: boolean): { throttle: number; steer: number } {
    const push = Math.min(1, Math.hypot(stick.x, stick.y));
    if (push === 0) {
      this.reversing = false;
      if (air) return { throttle: 0, steer: 0 };
      // Throttle against the motion is the brake (shared/sim/physics.ts); stop at a standstill
      // rather than setting off the other way.
      return { throttle: vf > 0.5 ? -RELEASE_BRAKE : vf < -0.5 ? RELEASE_BRAKE : 0, steer: 0 };
    }
    const err = wrapAngle(Math.atan2(stick.y, stick.x) - heading);
    const behind = Math.abs(err);
    if (air) return { throttle: push, steer: lock(err) };
    if (this.reversing && behind < REVERSE_OFF) this.reversing = false;
    else if (!this.reversing && behind > REVERSE_ON && vf < CRAWL) this.reversing = true;
    if (this.reversing) {
      // Backing up the vehicle's angle turns the other way for the same steer (physics flips it by
      // the sign of the speed), so steer against the tail's error to swing the tail toward the thumb.
      const tail = wrapAngle(err - Math.PI);
      return { throttle: -push, steer: vf < -0.1 ? -lock(tail) : lock(tail) };
    }
    // Pointing behind at speed: brake hard and hold the wheel straight until it's a crawl.
    if (behind > REVERSE_ON) return { throttle: -push, steer: 0 };
    return { throttle: behind > SHARP ? push * 0.5 : push, steer: lock(err) };
  }
}
