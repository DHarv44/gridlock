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
// At speed it steers more gently for small corrections and filters a thumb's wobble (a thumb is
// never still, and at 40 m/s a few degrees of wobble is a weave across the lane); a real swing of
// the thumb still goes straight through, so corners and handbrake turns aren't delayed.
import { wrapAngle } from '../../shared/math';
import type { VehicleSpec } from '../../shared/packs/types';
import { flies, handbrakeTurns, onLegs } from '../../shared/sim/kinds';

const DEG = Math.PI / 180;
/** Steering is full lock past this much error and in proportion below it: the AI's gain at a
 *  crawl, widening to FULL_LOCK_TOP at top speed so small corrections are gentle there. */
const FULL_LOCK = 24 * DEG, FULL_LOCK_TOP = 40 * DEG;
/** Within ON_LINE of the thumb the wheel is straight (and the road steer assist lines the car up
 *  with the lane). Out to SOFT (wider at speed, where a wobble matters most) the steering eases in
 *  (as the square of the error), so a wobbling thumb barely moves the car but a small offset still
 *  creeps in rather than stopping short. */
const ON_LINE = 1 * DEG, SOFT = 4 * DEG, SOFT_TOP = 10 * DEG;
/** Thumb wobble filter: changes of direction smaller than WOBBLE are eased in over a time that
 *  grows with speed (s) and with a lighter push (whose angle is noisier); bigger ones pass at once. */
const WOBBLE = 25 * DEG, EASE = 0.04, EASE_TOP = 0.15;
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

const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export interface DriveOut { throttle: number; steer: number; handbrake: boolean }

export class PointDrive {
  private mode: 'drive' | 'reverse' | 'spin' = 'drive';
  private spinDir = 1;
  /** The thumb's direction after the wobble filter (null: no thumb down). */
  private dir: number | null = null;

  reset(): void { this.mode = 'drive'; this.dir = null; }

  /** `stick`: screen direction (length 0..1 = push). `heading`: the vehicle's angle; `vx, vy` its
   *  velocity; `dt` the tick. */
  /** `spin`: pointing behind on the move is a handbrake turn (top-down); false behind the car
   *  (first person, the chase view), where pulling back brakes and then backs up. */
  step(stick: { x: number; y: number }, heading: number, vx: number, vy: number, spec: VehicleSpec, dt = 1 / 30, spin = true): DriveOut {
    const vf = vx * Math.cos(heading) + vy * Math.sin(heading);
    const speed = Math.hypot(vx, vy);
    const push = Math.min(1, Math.hypot(stick.x, stick.y));
    const fast = Math.min(1, Math.abs(vf) / Math.max(1, spec.maxSpeed));
    const lock = (e: number) => {
      const a = Math.abs(e), soft = mix(SOFT, SOFT_TOP, fast);
      if (a < ON_LINE) return 0;
      const ease = a < soft ? ((a - ON_LINE) / (soft - ON_LINE)) ** 2 : 1;
      return Math.max(-1, Math.min(1, ease * e / mix(FULL_LOCK, FULL_LOCK_TOP, fast)));
    };
    if (push === 0) {
      this.dir = null;
      this.mode = 'drive';
      if (flies(spec)) return { throttle: 0, steer: 0, handbrake: false };
      // Throttle against the motion is the brake (shared/sim/physics.ts); stop at a standstill
      // rather than setting off the other way.
      return { throttle: vf > 0.5 ? -RELEASE_BRAKE : vf < -0.5 ? RELEASE_BRAKE : 0, steer: 0, handbrake: false };
    }
    const raw = Math.atan2(stick.y, stick.x);
    const jump = this.dir === null ? Infinity : wrapAngle(raw - this.dir);
    if (Math.abs(jump) > WOBBLE) this.dir = raw;
    else {
      const ease = mix(EASE, EASE_TOP, fast) / Math.max(0.35, push);
      this.dir = wrapAngle(this.dir! + jump * Math.min(1, dt / ease));
    }
    const err = wrapAngle(this.dir - heading);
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
      else if (spin && handbrakeTurns(spec)) { this.mode = 'spin'; this.spinDir = Math.sign(err) || 1; }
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
