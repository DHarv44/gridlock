// Livestock left to itself (VehicleSpec.grazes): it stands cropping the grass a while, then ambles a
// few steps somewhere else, never far from where it was found. Gunfire still scatters it (spooked
// animals bolt, systems/spook.ts) and anyone driving it (a rider, a whistle) overrides this.
import { angleDiff, clamp, type Rect, rectContains } from '../../../shared/math';
import type { Vehicle } from '../entities';
import type { World } from '../world';

/** How far (m) it wanders from where it was found before turning back. */
const RANGE = 24;
/** A walk's throttle: a slow amble. */
const AMBLE = 0.22;

/** `pen`: the zoo pen it was found in (world/grounds.ts): it turns back from the fence. */
interface Graze { hx: number; hy: number; t: number; walk: boolean; heading: number; pen?: Rect }
const state = new WeakMap<Vehicle, Graze>();

/** How near the fence (m) a penned animal turns back toward the middle. */
const FENCE = 2.5;

const penAt = (w: World, x: number, y: number): Rect | undefined => {
  for (const g of w.city.grounds ?? []) for (const p of g.pens) if (rectContains(p.rect, x, y)) return p.rect;
  return undefined;
};

const nearFence = (v: Vehicle, r: Rect) => !rectContains(r, v.body.x, v.body.y, -FENCE);
const toMiddle = (v: Vehicle, r: Rect) => Math.atan2((r.y0 + r.y1) / 2 - v.body.y, (r.x0 + r.x1) / 2 - v.body.x);

/** A penned animal's next heading: anywhere, unless it's near the fence, then back toward the middle. */
const penHeading = (w: World, v: Vehicle, r: Rect): number | null => (nearFence(v, r) ? toMiddle(v, r) + w.rng.range(-0.6, 0.6) : null);

/** Whether this animal is grazing (left to itself): it moves under its own power. */
export const grazing = (v: Vehicle): boolean => !!v.spec.grazes && !v.wrecked && !v.seats[0] && !v.calledBy && !v.scripted;

export function graze(w: World, v: Vehicle, dt: number): void {
  let g = state.get(v);
  if (!g) state.set(v, (g = { hx: v.body.x, hy: v.body.y, t: w.rng.range(0, 6), walk: false, heading: v.body.angle, pen: penAt(w, v.body.x, v.body.y) }));
  g.t -= dt;
  // Walking into its pen's fence: stop there, and set off the other way next time.
  if (g.pen && g.walk && nearFence(v, g.pen) && Math.abs(angleDiff(v.body.angle, toMiddle(v, g.pen))) > 1.2) g.t = 0;
  if (g.t <= 0) {
    g.walk = !g.walk && w.rng.chance(0.55);
    g.t = g.walk ? w.rng.range(2, 6) : w.rng.range(5, 14);
    // Strayed too far: the next walk heads back toward home ground (in a pen, the pen's middle).
    const away = Math.hypot(v.body.x - g.hx, v.body.y - g.hy);
    g.heading = (g.pen ? penHeading(w, v, g.pen) : null)
      ?? (!g.pen && away > RANGE ? Math.atan2(g.hy - v.body.y, g.hx - v.body.x) + w.rng.range(-0.5, 0.5) : w.rng.range(-Math.PI, Math.PI));
  }
  v.ctl.sprint = false;
  v.ctl.handbrake = false;
  if (!g.walk) { v.ctl.throttle = 0; v.ctl.steer = 0; return; }
  v.ctl.steer = clamp(angleDiff(v.body.angle, g.heading) * 1.5, -1, 1);
  v.ctl.throttle = AMBLE;
}
