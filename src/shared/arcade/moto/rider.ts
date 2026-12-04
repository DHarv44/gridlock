// One rider on HOLESHOT's track, the player's or a computer's, steered by the same stick and
// buttons: A the throttle, B the turbo (faster, and it heats the engine; too hot and it cuts out
// until it cools), the stick up and down to change lanes, back and forward to lift and drop the
// nose: a wheelie on the ground (over whoops without the bumps slowing you), the bike's angle in
// the air. Land on the angle of the ground or near it and you keep going; well off and you crash,
// and the rider gets up and runs back to the bike.
import type { PadIn } from '../types';
import { groundAt, inWhoops, LANES, patchAt, slopeAt, START_X, type Track } from './track';

export const G = 22;
/** Top speeds (m/s): coasting, the throttle, the turbo; how fast it picks up. */
const V_A = 12.5, V_B = 17, ACC_A = 7, ACC_B = 10, COAST = 3;
/** Landings: within this of the ground's angle is perfect, within that a wobble, past it a crash. */
export const PERFECT = 0.2, WOBBLE = 0.5;
const STALL = 2.5, TUMBLE = 0.8, RUN_V = 5, MOUNT = 0.4;

export type Stage = 'ride' | 'tumble' | 'run' | 'mount';
export interface Rider {
  x: number; y: number; vy: number; v: number;
  /** Its lane, moving smoothly to `laneTo`. */
  lane: number; laneTo: number;
  air: boolean; pitch: number; wheelie: number; heat: number; stall: number;
  stage: Stage; timer: number;
  /** The rider's body while off the bike (thrown ahead, then running back). */
  bx: number; by: number;
  /** The last puddle it went through (each cools once); the step it finished on, or -1. */
  cooled: number; done: number;
  /** For the score: perfect landings, wheelie metres; this step's landing (for the look). */
  perfects: number; wheelies: number; landed: '' | 'perfect' | 'wobble';
  /** Whose bike it is (the player's seat at the cabinet; -1 for a computer rider), its colours. */
  seat: number; tint: number;
}

export function newRider(lane: number, seat: number, tint: number): Rider {
  return {
    x: START_X, y: 0, vy: 0, v: 0, lane, laneTo: lane, air: false, pitch: 0, wheelie: 0, heat: 0, stall: 0,
    stage: 'ride', timer: 0, bx: 0, by: 0, cooled: -1, done: -1, perfects: 0, wheelies: 0, landed: '', seat, tint,
  };
}

export function crash(r: Rider): void {
  if (r.stage !== 'ride') return;
  r.stage = 'tumble'; r.timer = TUMBLE;
  r.bx = r.x; r.by = r.y;
  // The bike goes down where it is; the rider flies on a little way.
  r.vy = 0; r.air = false; r.wheelie = 0;
  r.laneTo = r.lane = Math.round(r.lane);
}

export function stepRider(r: Rider, t: Track, inp: PadIn, dt: number): void {
  r.landed = '';
  if (r.stage !== 'ride') {
    r.timer -= dt;
    r.v = Math.max(0, r.v - 14 * dt);
    if (r.stage === 'tumble') { r.bx += (r.v * 0.6 + 3) * dt; if (r.timer <= 0) r.stage = 'run'; }
    else if (r.stage === 'run') { r.bx -= RUN_V * dt; if (r.bx <= r.x) { r.stage = 'mount'; r.timer = MOUNT; } }
    else if (r.timer <= 0) { r.stage = 'ride'; r.v = 0; r.heat *= 0.5; r.pitch = Math.atan(slopeAt(t, r.x)); }
    r.y = groundAt(t, r.x); r.by = groundAt(t, r.bx);
    return;
  }
  // The engine: the turbo heats it, the throttle holds it warm, letting off cools it.
  if (r.stall > 0) { r.stall -= dt; if (r.stall <= 0) r.heat = 0.5; }
  const on = r.stall <= 0, turbo = on && inp.b, gas = on && (inp.a || inp.b);
  if (turbo) r.heat += 0.24 * dt;
  else if (gas) r.heat += (0.35 - r.heat) * 0.4 * dt;
  else r.heat -= 0.2 * dt;
  r.heat = Math.max(0, r.heat);
  if (r.heat >= 1) { r.heat = 1; r.stall = STALL; }
  const lane = Math.round(r.laneTo);
  if (!r.air) {
    const top = turbo ? V_B : gas ? V_A : 0;
    if (r.v < top) r.v = Math.min(top, r.v + (turbo ? ACC_B : ACC_A) * dt);
    else r.v = Math.max(top, r.v - (gas ? ACC_A : COAST) * dt);
    r.v = Math.max(0, r.v - slopeAt(t, r.x) * 5 * dt);
    const p = patchAt(t, r.x, lane);
    if (p?.kind === 'mud') r.v = Math.min(r.v, 5.5);
    if (p?.kind === 'puddle' && r.cooled !== p.x) { r.cooled = p.x; r.heat = Math.max(0, r.heat - 0.4); }
    // Lanes change on the ground only, one at a time.
    if (Math.abs(r.lane - r.laneTo) < 0.05) {
      if (inp.y < -0.5 && r.laneTo > 0) r.laneTo--;
      else if (inp.y > 0.5 && r.laneTo < LANES - 1) r.laneTo++;
    }
    // The wheelie: back lifts the nose, too far and it goes over.
    r.wheelie = Math.max(0, r.wheelie + (inp.x < -0.3 ? 1.9 : inp.x > 0.3 ? -3 : -1.2) * dt);
    if (r.wheelie > 1.15) { crash(r); return; }
    if (r.wheelie > 0.25) r.wheelies += r.v * dt;
    else if (inWhoops(t, r.x)) r.v = Math.max(3, r.v - 14 * dt);
  }
  const d = Math.sign(r.laneTo - r.lane) * Math.min(Math.abs(r.laneTo - r.lane), 4 * dt);
  r.lane += d;
  const x1 = r.x + r.v * dt;
  if (!r.air) {
    // Leave the ground where it falls away faster than the bike would.
    const vy = r.v * slopeAt(t, r.x), free = r.y + vy * dt - (G * dt * dt) / 2, g1 = groundAt(t, x1);
    r.x = x1;
    if (g1 < free - 0.03) { r.air = true; r.vy = vy - G * dt; r.y = free; r.pitch = Math.atan(slopeAt(t, x1 - r.v * dt)) + r.wheelie; r.wheelie = 0; }
    else { r.y = g1; r.vy = 0; r.pitch = Math.atan(slopeAt(t, x1)) + r.wheelie; }
    return;
  }
  r.x = x1;
  r.vy -= G * dt;
  r.y += r.vy * dt;
  r.pitch = Math.max(-1.4, Math.min(1.6, r.pitch - inp.x * 2.6 * dt));
  const g1 = groundAt(t, r.x);
  if (r.y > g1) return;
  // Touch down: how far the bike's angle is off the ground's.
  r.air = false; r.y = g1; r.vy = 0;
  const off = Math.abs(r.pitch - Math.atan(slopeAt(t, r.x)));
  if (off < PERFECT) { r.perfects++; r.landed = 'perfect'; }
  else if (off < WOBBLE) { r.v *= 0.7; r.landed = 'wobble'; }
  else { crash(r); return; }
  r.pitch = Math.atan(slopeAt(t, r.x));
}
