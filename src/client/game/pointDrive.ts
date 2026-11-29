// Point-to-go driving for touch: the thumb points where you want to go on screen, as on foot, and
// this works out gas, brake, steering and handbrake to take the vehicle there.
//   - Pointing anywhere ahead or to the side: drive and steer toward it (the way the AI drivers
//     steer toward a point, server/game/ai/driving.ts steerTo).
//   - Pointing away from where you're facing, on the move: a handbrake turn. The wheels lock and
//     the car slews round toward the thumb's side; it lets go once it faces the thumb and drives off.
//     Long rigs, which don't slew on the handbrake, brake instead.
//   - Pointing away at a crawl or standing: back up that way (the tail swings toward the thumb).
//   - Animals turn about where they stand, so a rider pointing behind just walks round.
//   - Letting go brakes to a stop, as letting go on foot stops you. Aircraft just drift.
import { wrapAngle } from '../../shared/math';
import type { VehicleSpec } from '../../shared/packs/types';
import { flies, handbrakeTurns, onLegs } from '../../shared/sim/kinds';

const DEG = Math.PI / 180;
/** Steering is full lock past this much error and in proportion below it (the AI's gain). */
const FULL_LOCK = 24 * DEG;
/** Inside this, steering lets go so the road steer assist can line the car up with the lane. */
const STRAIGHT = 3 * DEG;
/** Pointing further from the nose than this counts as "behind": spin round, or back up. */
const BEHIND = 120 * DEG;
/** Backing up carries on until the thumb is back within this of the nose. */
const REVERSE_OFF = 95 * DEG;
/** The handbrake turn lets go when the nose is within this of the thumb. */
const SPIN_DONE = 30 * DEG;
/** Forward speed (m/s) from which pointing behind spins round; under it, it backs up. */
const SPIN_MIN = 4;
/** A handbrake turn that has run out of speed (m/s) before coming round gives up. */
const SPIN_STALL = 1.2;
/** Sharp turns ease off the gas so the car comes round instead of running wide. */
const SHARP = 70 * DEG;
const RELEASE_BRAKE = 0.6;

const lock = (err: number) => (Math.abs(err) < STRAIGHT ? 0 : Math.max(-1, Math.min(1, err / FULL_LOCK)));

export interface DriveOut { throttle: number; steer: number; handbrake: boolean }

export class PointDrive {
  private mode: 'drive' | 'reverse' | 'spin' = 'drive';
  private spinDir = 1;

  reset(): void { this.mode = 'drive'; }

  /** `stick`: screen direction (length 0..1 = push). `heading`: the vehicle's angle; `vx, vy` its velocity. */
  step(stick: { x: number; y: number }, heading: number, vx: number, vy: number, spec: VehicleSpec): DriveOut {
    const vf = vx * Math.cos(heading) + vy * Math.sin(heading);
    const speed = Math.hypot(vx, vy);
    const push = Math.min(1, Math.hypot(stick.x, stick.y));
    if (push === 0) {
      this.mode = 'drive';
      if (flies(spec)) return { throttle: 0, steer: 0, handbrake: false };
      // Throttle against the motion is the brake (shared/sim/physics.ts); stop at a standstill
      // rather than setting off the other way.
      return { throttle: vf > 0.5 ? -RELEASE_BRAKE : vf < -0.5 ? RELEASE_BRAKE : 0, steer: 0, handbrake: false };
    }
    const err = wrapAngle(Math.atan2(stick.y, stick.x) - heading);
    const off = Math.abs(err);
    if (flies(spec)) return { throttle: push, steer: lock(err), handbrake: false };
    if (onLegs(spec)) return { throttle: off > SHARP ? Math.min(push, 0.3) : push, steer: lock(err), handbrake: false };

    if (this.mode === 'spin') {
      if (off < SPIN_DONE) this.mode = 'drive';
      else if (speed < SPIN_STALL) this.mode = off > BEHIND ? 'reverse' : 'drive';
    } else if (this.mode === 'reverse') {
      if (off < REVERSE_OFF) this.mode = 'drive';
    } else if (off > BEHIND) {
      if (vf < SPIN_MIN) this.mode = 'reverse';
      else if (handbrakeTurns(spec)) { this.mode = 'spin'; this.spinDir = Math.sign(err) || 1; }
    }

    // Wheels locked, steering hard toward the thumb's side (the side picked when the turn began,
    // so it doesn't flip as the thumb passes straight behind).
    if (this.mode === 'spin') return { throttle: 0, steer: this.spinDir, handbrake: true };
    if (this.mode === 'reverse') {
      // Backing up turns the vehicle's angle the other way for the same steer (physics flips it by
      // the sign of the speed), so steer against the tail's error to swing the tail toward the thumb.
      const tail = wrapAngle(err - Math.PI);
      return { throttle: -push, steer: vf < -0.1 ? -lock(tail) : lock(tail), handbrake: false };
    }
    // Still behind at speed (a long rig that can't slew): brake straight until it's a crawl.
    if (off > BEHIND) return { throttle: -push, steer: 0, handbrake: false };
    // Coming out of a handbrake turn the car can still be sliding tail-first, which flips what the
    // steering does (as backing up does), so steer the other way until it's rolling forward.
    const steer = vf < -0.5 ? -lock(err) : lock(err);
    return { throttle: off > SHARP ? push * 0.5 : push, steer, handbrake: false };
  }
}
