// Tire marks and tire smoke from cars working their tires past grip: handbrake slides and spins,
// very fast sharp turns, slamming the brakes. The load is read from how the car moves: sideways slip
// (a handbrake slide), cornering force (turn rate x speed) and braking (speed lost per second), in
// m/s². Each car working hard lays an
// unbroken streak from its rear wheels (a mark from where each wheel was to where it is now, every
// so often) that breaks when it eases off; harder still, it smokes. `squeal` is the hardest this
// frame (for the tire sound).
import { angleDiff } from '../../shared/math';
import type { VehicleSpec } from '../../shared/packs';
import { skids } from '../../shared/sim/kinds';
import { TYRES_BLOW_S } from '../../shared/sim/physics';
import type { Effects } from './effects';

/** Tire load (m/s²) where tires start to mark, where they smoke, and as hard as it gets. Game cars
 *  corner far harder than real ones, so only a fast, sharp turn gets there; an ordinary corner
 *  doesn't. */
const MARK_LOAD = 30, SMOKE_LOAD = 38, FULL_LOAD = 50;
/** Braking as hard as the car can counts as this much load (so only slamming the brakes marks). */
const BRAKE_LOAD = 46;
// A straight handbrake stop uses 65% of the normal braking force. At that rate
// the tires should mark and squeal, just below the smoke threshold.
const LOCKED_LOAD = 57;
/** A sideways slide (the handbrake) counts this much per m/s of slip: a couple of m/s marks. */
const SLIP_LOAD = 11;
/** Below this speed (m/s) nothing marks. */
const MIN_SPEED = 3;
/** How far a wheel travels between marks (m). */
const STEP = 0.35;

interface Track { a: number; speed: number; load: number; wheels: number[] | null; burnT: number }

export class Skids {
  private cars = new Map<number, Track>();
  /** The hardest load this frame (0..1) and where, for the tire sound. */
  squeal = { k: 0, x: 0, y: 0 };

  /** Call once a frame before the cars. */
  begin(): void { this.squeal.k = 0; this.rim.k = 0; }

  forget(id: number): void { this.cars.delete(id); }

  /** One car, every frame: position, heading, velocity and height above the road. */
  update(fx: Effects, id: number, spec: VehicleSpec, x: number, y: number, a: number, vx: number, vy: number, alt: number, dt: number, burnout = false, handbrake = false): void {
    const speed = Math.hypot(vx, vy);
    let t = this.cars.get(id);
    if (!t) this.cars.set(id, t = { a, speed, load: 0, wheels: null, burnT: 0 });
    if (dt <= 0) return;
    if (burnout) { this.burnout(fx, t, spec, x, y, a, dt); return; }
    t.burnT = Math.max(0, t.burnT - dt * 2);
    // Cornering (turn rate x speed) or braking, smoothed so one jumpy frame doesn't mark.
    const slip = Math.abs(-vx * Math.sin(a) + vy * Math.cos(a));
    // Locked rear wheels slide at a lower deceleration than a full service-brake stop.
    const braking = (t.speed - speed) / dt / spec.brake;
    const raw = skids(spec) && alt < 0.2 && speed > MIN_SPEED
      ? Math.max(Math.abs(angleDiff(t.a, a) / dt) * speed, braking * (handbrake ? LOCKED_LOAD : BRAKE_LOAD), slip * SLIP_LOAD) : 0;
    t.load += (raw - t.load) * Math.min(1, dt * 12);
    t.a = a; t.speed = speed;
    if (t.load < MARK_LOAD) { t.wheels = null; return; }
    const k = Math.min(1, (t.load - MARK_LOAD) / (FULL_LOAD - MARK_LOAD));
    if (k > this.squeal.k) this.squeal = { k, x, y };
    // The rear wheels.
    const c = Math.cos(a), s = Math.sin(a);
    const bx = x - c * spec.length * 0.33, by = y - s * spec.length * 0.33;
    const ox = -s * (spec.width / 2 - 0.25), oy = c * (spec.width / 2 - 0.25);
    const now = [bx + ox, by + oy, bx - ox, by - oy];
    const was = t.wheels;
    if (!was) t.wheels = now;
    else if (Math.hypot(now[0] - was[0], now[1] - was[1]) > STEP) {
      fx.skid(was[0], was[1], now[0], now[1], k);
      fx.skid(was[2], was[3], now[2], now[3], k);
      t.wheels = now;
    }
    if (t.load > SMOKE_LOAD && Math.random() < dt * 30 * k) {
      fx.tyreSmoke(now[0], now[1], k);
      fx.tyreSmoke(now[2], now[3], k);
    }
  }

  /** A burnout: the rear tires spinning on the spot, full squeal, smoke, rubber laid down where they
   *  sit (and in arcs as the tail swings round). The longer it goes on the hotter the tires get and
   *  the more smoke pours off them, thicker and darker, until they blow (TYRES_BLOW_S). */
  private burnout(fx: Effects, t: Track, spec: VehicleSpec, x: number, y: number, a: number, dt: number): void {
    t.load = FULL_LOAD; t.a = a; t.speed = 0;
    t.burnT += dt;
    const heat = Math.min(1, t.burnT / TYRES_BLOW_S);
    this.squeal = { k: 1, x, y };
    const c = Math.cos(a), s = Math.sin(a);
    const bx = x - c * spec.length * 0.33, by = y - s * spec.length * 0.33;
    const ox = -s * (spec.width / 2 - 0.25), oy = c * (spec.width / 2 - 0.25);
    const now = [bx + ox, by + oy, bx - ox, by - oy];
    const was = t.wheels ?? now;
    // A short dab under each wheel (spinning in place), or the arc it swung through.
    for (const w of [0, 2]) {
      const moved = Math.hypot(now[w] - was[w], now[w + 1] - was[w + 1]) > 0.05;
      if (moved || Math.random() < dt * 8) fx.skid(moved ? was[w] : now[w] - c * 0.25, moved ? was[w + 1] : now[w + 1] - s * 0.25, now[w], now[w + 1], 1);
    }
    t.wheels = now;
    // A wisp at first, pouring off them as they heat up (render/tireSmoke.ts), thrown out behind; a
    // busy smoke pool takes fewer.
    const smoke = fx.puffs, rate = (6 + 24 * heat ** 1.2) * Math.max(0.2, 1 - smoke.load);
    for (let n = dt * rate; n > 0; n--) {
      if (n < 1 && Math.random() > n) break;
      smoke.puff(now[0], now[1], heat, -c, -s); smoke.puff(now[2], now[3], heat, -c, -s);
    }
  }

  /** The loudest car on its rims this frame (k 0..1 by speed) and where, for the grinding sound. */
  rim = { k: 0, x: 0, y: 0 };
  /** A car on its rims rolling at `k` (0..1) of a fast clip. */
  grind(x: number, y: number, k: number): void { if (k > this.rim.k) this.rim = { k, x, y }; }
}
