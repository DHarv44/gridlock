// How a snowmobile goes (movement kinds with `skis`: sim/kinds.ts), on the snow the streets and the
// ground hold (sim/snow.ts surface codes). Its track bites and its skis steer in snow, so on snow it
// holds the way it was built to (no slipping: the ordinary snow effect is for tires). On bare ground,
// pavement or a dry field, the skis grind and the track can't push: it bogs down to a crawl, steers
// badly and scrapes to a stop. And going fast over a plowed berm, where a street's snow meets the
// deep snow beside it, kicks it into the air for a jump. Shared: the server moves it, the client
// predicts its own the same way.
import { clamp } from '../math';
import type { VehicleSpec } from '../packs/types';
import { isPacked, snowDepthIn } from './snow';

/** Inches of snow under it before it's fully on its element; a dusting under half an inch is bare. */
const BARE_IN = 0.5, FULL_IN = 3;
/** A plow's packed layer rides like this much more snow (a plowed street is a groomed trail). */
const PACKED_IN = 2.5;

/** How bogged down it is on this surface: 0 on snow, 1 on bare ground (a dry day: code 0). */
export function sledBog(code: number): number {
  const d = snowDepthIn(code) + (isPacked(code) ? PACKED_IN : 0);
  return 1 - clamp((d - BARE_IN) / (FULL_IN - BARE_IN), 0, 1);
}

/** What bare ground leaves of its pull, its top speed and its steering; how much harder it stops. */
const BOG = { accel: 0.35, speed: 0.4, turn: 0.45, brake: 1.4 };
/** On bare ground the skis drag: this share of its speed scraped off a second. */
const BOG_DRAG = 0.45;

/** The spec it rides with on this surface (cached per spec and bog step). */
const cache = new Map<VehicleSpec, VehicleSpec[]>();
const STEPS = 8;
export function sledSpec(spec: VehicleSpec, code: number): VehicleSpec {
  const n = Math.round(sledBog(code) * STEPS);
  if (!n) return spec;
  let m = cache.get(spec);
  if (!m) cache.set(spec, (m = []));
  let out = m[n];
  if (!out) {
    const k = n / STEPS, mix = (bare: number) => 1 + (bare - 1) * k;
    out = m[n] = { ...spec, accel: spec.accel * mix(BOG.accel), maxSpeed: spec.maxSpeed * mix(BOG.speed),
      turnRate: spec.turnRate * mix(BOG.turn), brake: spec.brake * mix(BOG.brake) };
  }
  return out;
}

/** Forward speed `vf` after a tick of the skis scraping over bare ground. */
export const sledDrag = (vf: number, code: number, dt: number): number => vf - vf * BOG_DRAG * sledBog(code) * dt;

/** Moving faster than this (m/s), on bare ground the skis grind (sparks and the scrape: client). */
const GRIND_SPEED = 1.5;
export const grinding = (code: number, speed: number): boolean => speed > GRIND_SPEED && sledBog(code) > 0.5;

/** The body fields a sled keeps: `vz`, up (m/s) while it's in the air; `bed`, the depth it last
 *  rode on (half inches), to feel a berm as it crosses one. */
export interface SledBody { x: number; y: number; vx: number; vy: number; av: number; angle: number; alt: number; vz?: number; bed?: number }

/** A change in depth (half inches) from one tick to the next as big as this is a berm... */
const KICK_STEP = 6;
/** ...and crossing it faster than this (m/s, about 25 mph) throws it up off it... */
const KICK_SPEED = 11;
/** ...at up to this (m/s up: a second or so in the air). */
const KICK_MAX = 5.5;
const GRAVITY = 9.8;

export const airborne = (b: SledBody): boolean => (b.vz ?? 0) !== 0 || b.alt > 0;

/** Rides over the surface `code`: across a berm fast enough it leaves the ground (true). */
export function kick(b: SledBody, code: number): boolean {
  const bed = code & 31, was = b.bed ?? bed;
  b.bed = bed;
  const step = Math.abs(bed - was), speed = Math.hypot(b.vx, b.vy);
  if (step < KICK_STEP || speed < KICK_SPEED) return false;
  b.vz = Math.min(KICK_MAX, speed * 0.22 * Math.min(1, step / 12));
  b.alt = 0.01;
  return true;
}

/** A tick in the air, before it moves on (physics.ts moves it): it flies on the way it was going
 *  (no steering, no grip, nothing to push on) and comes down; landing, it loses a little speed and
 *  settles in line with where it points. */
export function stepAir(b: SledBody, dt: number): void {
  b.vz = (b.vz ?? 0) - GRAVITY * dt;
  b.alt += b.vz * dt;
  b.av *= Math.exp(-1.5 * dt);
  b.angle += b.av * dt;
  if (b.alt > 0) return;
  b.alt = 0; b.vz = 0;
  const fx = Math.cos(b.angle), fy = Math.sin(b.angle);
  const vf = (b.vx * fx + b.vy * fy) * LANDING, vl = (-b.vx * fy + b.vy * fx) * LANDING * 0.5;
  b.vx = fx * vf - fy * vl; b.vy = fy * vf + fx * vl;
}
const LANDING = 0.9;
