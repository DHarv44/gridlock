// A trailer's mass (shared/sim/trailer.ts runs it, on the server and in the client's prediction):
// the trailer is a rigid body pinned to the tractor at the hitch and rolling on its own axle. Each
// tick the tractor has moved on its own (physics.ts stepVehicle); then the pin and the trailer's
// tires are settled with impulses, so a heavy trailer drags on a pull, rolls on into the tractor
// under braking, shoves its tail out in a corner, and sways at speed (its tires give a little more
// the faster it goes). Its tires hold only what the road allows (snow.ts): braking hard on a wet or
// snowy road its wheels lock, it stops holding a line and swings out, and the push at the hitch
// spins the tractor into a jackknife.
import type { VehicleSpec } from '../packs';
import { skids } from './kinds';
import { slicknessFor, wetOf } from './snow';

/** How the trailer is moving: its yaw rate (rad/s) and its center's velocity (m/s); `at`, the
 *  heading these belong to (anything else that sets the heading starts it afresh). */
export interface TrailerMotion { rate: number; vx: number; vy: number; at: number }

const G = 9.8;
/** Tire grip on dry pavement (a share of g). */
const MU_DRY = 0.85;
/** A wet road is worse for a trailer's tires than the snow code says for a car's (per wetness). */
const WET = 0.15;
/** A rolling trailer's drag (m/s²). */
const ROLLING = 0.25;
/** What a trailer's own brakes do on dry pavement (m/s²), unless its pack says. */
const BRAKES = 4.5;
/** Locked wheels slide: this share of the grip, which no longer holds a line. */
const SLIDING = 0.8;
/** Pin and tire passes each tick. */
const PASSES = 6;
/** The tractor's drive axles carry this share of its weight and the trailer's nose (what its axle
 *  doesn't); a shove at the hitch harder than they can hold sideways throws it into a slide
 *  (Body.skid, seconds). */
const DRIVE_SHARE = 0.55, SHOVED = 0.35;
/** Its tires' cornering stiffness (per unit mass, m/s): at walking pace they hold the trailer to
 *  its line at once, at speed a slide is taken out a little at a time (and it can sway). */
const STIFF = 60;
/** On a road this slick, standing on the brakes locks the tractor's wheels too (no ABS): with no
 *  hold sideways, the trailer's shove at the hitch swings it around (a jackknife). */
const LOCK_GRIP = 0.62, LOCK_PEDAL = 0.8, LOCKED = 0.5;

/** What the trailer's tires can hold on surface code `surface` (a share of g). */
export function trailerGrip(spec: VehicleSpec, surface: number): number {
  const s = slicknessFor(spec, surface) + wetOf(surface) * WET;
  return MU_DRY * Math.max(0.28, 1 - 0.6 * s);
}

/** The trailer's mass (kg, as it usually runs loaded) and the tractor's. */
export const trailerMass = (spec: VehicleSpec): number => spec.trailer?.mass ?? spec.mass * 0.5;

interface RigBody { x: number; y: number; angle: number; vx: number; vy: number; av: number; skid?: number }

/** A fresh motion for a trailer at `angle`, rolling with the hitch at `rate`. */
export function restMotion(b: RigBody, off: number, angle: number, d: number, rate: number): TrailerMotion {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const hvx = b.vx + b.av * s * off, hvy = b.vy - b.av * c * off;
  // The hitch end of the trailer moves with the hitch; its center trails by d.
  return { rate, vx: hvx + rate * d * Math.sin(angle), vy: hvy - rate * d * Math.cos(angle), at: angle };
}

/**
 * Settles the pin and the trailer's tires for one tick and turns the trailer: returns its new
 * heading; `m` and the tractor's body `b` are updated. `axle`: hitch to axle (m); `braking`: how
 * hard the driver is on the brakes (0..1); `surface`: the code under the rig (snow.ts).
 */
export function settleTrailer(b: RigBody, spec: VehicleSpec, m: TrailerMotion, angle: number, off: number, axle: number,
  dt: number, braking: number, surface: number): number {
  const t = spec.trailer!;
  const M = spec.mass, mt = trailerMass(spec);
  const d = Math.min(t.length / 2, axle * 0.9), back = axle - d;
  // A tractor on tires is spun by the trailer; a horse team holds its own heading on its legs (the
  // wagon drags and pushes it only along its line), so it never slides or jackknifes.
  const slides = skids(spec);
  const Itr = slides ? M * (spec.length ** 2 + spec.width ** 2) / 12 : Infinity, It = mt * (t.length ** 2 + t.width ** 2) / 12;
  const ux = Math.cos(angle), uy = Math.sin(angle), nx = -uy, ny = ux;
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const rhx = -c * off, rhy = -s * off;          // the hitch, from the tractor's center
  const rex = ux * d, rey = uy * d;              // the hitch end, from the trailer's center
  const rax = -ux * back, ray = -uy * back;      // the axle, from the trailer's center
  const mu = trailerGrip(spec, surface), most = mu * G * mt * (d / axle) * dt; // the axle's grip, an impulse

  // The axle: how fast it's rolling and sliding.
  const along = (m.vx - m.rate * ray) * ux + (m.vy + m.rate * rax) * uy;
  // Brakes (the trailer's own) and rolling drag, along its length; past its grip, the wheels lock.
  const want = (braking * (t.brakes ?? BRAKES) + ROLLING) * mt * dt;
  const locked = braking > 0 && want > most;
  if (!locked) {
    const j = Math.min(want, Math.abs(along) * mt) * -Math.sign(along);
    m.vx += ux * j / mt; m.vy += uy * j / mt;
  }
  const side = !locked ? Math.sqrt(Math.max(0, most * most - want * want)) : 0;
  // The tractor's drive wheels locked on a slick road (no ABS): they hold nothing sideways, and the
  // trailer rolling on into it swings it around.
  if (slides && braking >= LOCK_PEDAL && mu < LOCK_GRIP && b.vx * c + b.vy * s > 3) b.skid = Math.max(b.skid ?? 0, LOCKED);
  // Its tires give with speed: the faster it goes, the more of a slide is left to the next tick.
  const give = 1 - Math.min(1, STIFF * dt / (Math.max(0.5, Math.abs(along)) * Math.max(0.05, t.sway ?? 1)));
  const slip0 = axleSlip(m, rax, ray, nx, ny);
  const kSide = 1 / mt + back * back / It;
  let held = 0, heldX = 0, heldY = 0, shoveX = 0, shoveY = 0;

  for (let pass = 0; pass <= PASSES; pass++) {
    // The pin: the hitch end of the trailer moves with the tractor's hitch.
    const dx = b.vx - b.av * rhy - (m.vx - m.rate * rey), dy = b.vy + b.av * rhx - (m.vy + m.rate * rex);
    const k11 = 1 / M + rhy * rhy / Itr + 1 / mt + rey * rey / It;
    const k22 = 1 / M + rhx * rhx / Itr + 1 / mt + rex * rex / It;
    const k12 = -rhx * rhy / Itr - rex * rey / It;
    const det = k11 * k22 - k12 * k12;
    const px = -(k22 * dx - k12 * dy) / det, py = -(k11 * dy - k12 * dx) / det;
    b.vx += px / M; b.vy += py / M; b.av += (rhx * py - rhy * px) / Itr;
    m.vx -= px / mt; m.vy -= py / mt; m.rate -= (rex * py - rey * px) / It;
    shoveX += px; shoveY += py;
    if (pass === PASSES) break;
    // The tires: rolling, they hold it from sliding sideways (as much as the road allows); locked,
    // they only scrub against whichever way the axle slides.
    if (!locked) {
      const slip = axleSlip(m, rax, ray, nx, ny) - slip0 * give;
      const was = held;
      held = Math.max(-side, Math.min(side, held - slip / kSide));
      applyAxle(m, nx * (held - was), ny * (held - was), rax, ray, mt, It);
    } else {
      const vax = m.vx - m.rate * ray, vay = m.vy + m.rate * rax;
      let jx = heldX - vax / kSide, jy = heldY - vay / kSide;
      const j = Math.hypot(jx, jy), cap = SLIDING * mu * G * mt * (d / axle) * dt;
      if (j > cap) { jx *= cap / j; jy *= cap / j; }
      applyAxle(m, jx - heldX, jy - heldY, rax, ray, mt, It);
      heldX = jx; heldY = jy;
    }
  }
  // Shoved sideways at the hitch harder than its drive wheels can hold: the tractor slides.
  const sideways = Math.abs(-shoveX * s + shoveY * c);
  if (slides && sideways > mu * G * (M * DRIVE_SHARE + mt * (1 - d / axle)) * dt) b.skid = Math.max(b.skid ?? 0, SHOVED);
  return angle + m.rate * dt;
}

/** Sideways speed of the trailer's axle (m/s). */
const axleSlip = (m: TrailerMotion, rax: number, ray: number, nx: number, ny: number): number =>
  (m.vx - m.rate * ray) * nx + (m.vy + m.rate * rax) * ny;

function applyAxle(m: TrailerMotion, jx: number, jy: number, rax: number, ray: number, mt: number, It: number): void {
  m.vx += jx / mt; m.vy += jy / mt; m.rate += (rax * jy - ray * jx) / It;
}
