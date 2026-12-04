// A truck on the racer cabinet's track (ported from MUDLINE's arcade handling, the mudline repo,
// src/sim/truck.ts, without the sprung suspension or bridges): steering that needs speed to bite,
// grip that lets the back step out, mud and water that slow you, jumps that throw you and whoops
// that hop you, and the barrier you bounce off. Plus the dust, spray and tyre marks it leaves.
import { DIRT, JUMP, MUD, nearAt, sdAt, surfAt, type Track, WATER, WHOOPS } from './track';

export interface Stats {
  top: number; accel: number; grip: number; turn: number;
  /** Speed kept through mud (0..1); on landing a jump; on each whoop. */
  mud: number; land: number; whoop: number;
  /** How far it flies off a ramp; turning in the air; weight in a knock. */
  jump: number; air: number; mass: number;
  /** Top speed while the nitro burns, and for how many seconds. */
  boost: number; boostTime: number;
}

export interface Controls { steer: number; gas: number; brake: number; nitro: boolean }
export const NO_CONTROLS: Controls = { steer: 0, gas: 0, brake: 0, nitro: false };

export interface Truck {
  slot: number; human: boolean; name: string; color: number; radius: number; stats: Stats;
  x: number; y: number; z: number; vz: number; vx: number; vy: number; h: number;
  /** Nearest centreline sample; laps done; next checkpoint; checkpoints passed; progress; place now. */
  idx: number; lap: number; cp: number; passed: number; score: number; pos: number;
  finished: boolean; finishTime: number; place: number;
  nitro: number; nitroT: number; nitroHeld: boolean; cash: number;
  lastSurf: number; lastPow: number; whoop: number; bigAir: boolean; slip: number;
  /** Top-speed factor the race gives a computer driver to keep it in touch; 1 for a player. */
  pace: number;
  ai: { lane: number; laneT: number; stuck: number; rev: number };
}

export interface Particle { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; size: number }

/** What a truck needs of the race it's in. */
export interface RaceWorld {
  track: Track;
  rand: () => number;
  parts: Particle[];
  /** Pairs of wheel positions to stamp onto the track as tyre marks (the look takes them). */
  marks: number[];
}

const GRAVITY = 200;
export const speedOf = (t: Truck) => Math.hypot(t.vx, t.vy);

export function emit(w: RaceWorld, x: number, y: number, vx: number, vy: number, life: number, color: string, size = 1): void {
  if (w.parts.length >= 300) w.parts.shift();
  w.parts.push({ x, y, vx, vy, life, max: life, color, size });
}

export function stepParts(w: RaceWorld, dt: number): void {
  for (let i = w.parts.length - 1; i >= 0; i--) {
    const p = w.parts[i];
    if ((p.life -= dt) <= 0) { w.parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.vx *= 1 - 2.5 * dt; p.vy *= 1 - 2.5 * dt;
  }
}

export function stepTruck(t: Truck, c: Controls, w: RaceWorld, dt: number): void {
  const tr = w.track, st = t.stats, grounded = t.z <= 0;
  const surf = grounded ? surfAt(tr, t.x, t.y) : DIRT;
  let maxV = st.top * t.pace, acc = st.accel, grip = st.grip;
  if (surf === MUD) { maxV *= st.mud; grip *= 0.45; }
  else if (surf === WATER) { maxV *= 0.72; grip *= 0.7; }
  else if (surf === JUMP) t.lastPow = tr.samplePow[nearAt(tr, t.x, t.y)];
  if (c.nitro && !t.nitroHeld && t.nitro > 0 && t.nitroT <= 0 && grounded) { t.nitro--; t.nitroT = st.boostTime; }
  t.nitroHeld = c.nitro;
  if (t.nitroT > 0) { t.nitroT -= dt; maxV *= st.boost; acc *= 2.8; }

  if (grounded) {
    // Steering bites with speed (and the other way in reverse); the sideways slide bleeds off by the grip.
    let fx = Math.cos(t.h), fy = Math.sin(t.h), vf = t.vx * fx + t.vy * fy;
    const k = Math.min(1, Math.abs(vf) / 30) * (vf < 0 ? -1 : 1);
    t.h += c.steer * st.turn * k * dt;
    fx = Math.cos(t.h); fy = Math.sin(t.h);
    vf = t.vx * fx + t.vy * fy;
    let vl = -t.vx * fy + t.vy * fx;
    if (c.gas > 0 && vf < maxV) vf += acc * c.gas * (1.15 - Math.max(0, vf) / maxV) * dt;
    if (vf > maxV) vf -= (vf - maxV) * 2.5 * dt;
    if (c.brake > 0) { vf -= (vf > 4 ? 170 : 70) * dt; if (vf < -42) vf = -42; }
    if (c.gas <= 0 && c.brake <= 0) vf *= Math.exp(-0.8 * dt);
    t.slip = Math.abs(vl);
    vl *= Math.exp(-grip * dt);
    t.vx = fx * vf - fy * vl; t.vy = fy * vf + fx * vl;
  } else {
    t.h += c.steer * st.air * dt;
  }
  t.x += t.vx * dt; t.y += t.vy * dt;
  const sp = speedOf(t);

  if (grounded) {
    if (t.lastSurf === JUMP && surf !== JUMP && sp > 45) {
      t.vz = Math.min(110, sp * 0.5 * st.jump * t.lastPow); t.z = 0.01; t.bigAir = true;
    } else if (surf === WHOOPS && sp > 40) {
      t.whoop -= sp * dt;
      if (t.whoop <= 0) { t.whoop = 10; t.vz = 15; t.z = 0.01; t.bigAir = false; t.vx *= st.whoop; t.vy *= st.whoop; }
    }
    t.lastSurf = surf;
  } else {
    t.vz -= GRAVITY * dt; t.z += t.vz * dt;
    if (t.z <= 0) {
      t.z = 0; t.vz = 0;
      if (t.bigAir) {
        t.vx *= st.land; t.vy *= st.land;
        for (let i = 0; i < 8; i++) { const a = w.rand() * Math.PI * 2; emit(w, t.x, t.y, Math.cos(a) * 30, Math.sin(a) * 30, 0.4, '#e8c898', 1.5); }
      }
      t.lastSurf = surfAt(tr, t.x, t.y);
    }
  }
  collideWall(t, w, dt);
  effects(t, w, surf, sp, dt, grounded);
}

function collideWall(t: Truck, w: RaceWorld, dt: number): void {
  const tr = w.track, d = sdAt(tr, t.x, t.y) + t.radius;
  if (d <= 0) return;
  const gx = sdAt(tr, t.x + 1, t.y) - sdAt(tr, t.x - 1, t.y), gy = sdAt(tr, t.x, t.y + 1) - sdAt(tr, t.x, t.y - 1);
  const len = Math.hypot(gx, gy);
  if (len < 1e-4) {
    // Somehow beyond the barrier: back on the racing line.
    const i = Math.round(t.idx) % tr.n;
    t.x = tr.sx[i]; t.y = tr.sy[i]; t.vx = t.vy = 0;
    return;
  }
  const nx = gx / len, ny = gy / len;
  t.x -= nx * d; t.y -= ny * d;
  const vn = t.vx * nx + t.vy * ny;
  if (vn > 0) {
    t.vx -= nx * vn * 1.25; t.vy -= ny * vn * 1.25;
    const fr = Math.exp(-1.2 * dt);
    t.vx *= fr; t.vy *= fr;
  }
}

function effects(t: Truck, w: RaceWorld, surf: number, sp: number, dt: number, grounded: boolean): void {
  const r = w.rand, bx = t.x - Math.cos(t.h) * 6, by = t.y - Math.sin(t.h) * 6;
  if (t.nitroT > 0) emit(w, bx, by - t.z, -t.vx * 0.2 + (r() - 0.5) * 20, -t.vy * 0.2 + (r() - 0.5) * 20, 0.25, r() < 0.5 ? '#ffd040' : '#ff7020', 2);
  if (!grounded || sp < 30) return;
  if (surf === WATER) { if (r() < dt * 40) emit(w, bx, by, (r() - 0.5) * 50, (r() - 0.5) * 50 - 10, 0.35, r() < 0.5 ? '#bfe4ff' : '#6ab0f0', 1.5); }
  else if (surf === MUD) { if (r() < dt * 30) emit(w, bx, by, (r() - 0.5) * 40, (r() - 0.5) * 40, 0.4, '#4a2c18', 1.5); }
  else if (r() < dt * (8 + t.slip * 0.6)) emit(w, bx, by, (r() - 0.5) * 14, (r() - 0.5) * 14 - 4, 0.45, '#e6cda4', 1);
  if (t.slip > 22 || surf === MUD) {
    const lx = -Math.sin(t.h) * 4, ly = Math.cos(t.h) * 4;
    w.marks.push(bx + lx, by + ly, bx - lx, by - ly);
  }
}
