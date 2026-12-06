// Livestock left to itself (VehicleSpec.grazes): it stands cropping the grass a while, then ambles a
// few steps somewhere else, never far from where it was found. Gunfire still scatters it (spooked
// animals bolt, systems/spook.ts) and anyone driving it (a rider, a whistle) overrides this.
// A zoo animal (world/grounds.ts) keeps to the ground its pen leaves it, clear of the shelter and
// rocks round the back, and now and then wanders up to the viewing barrier and stands there facing
// the visitors. Whatever happens it stays in its pen (keepPenned, every tick). A ranch's horses are
// the same in their paddocks (world/ranch.ts) until someone rides one out.
import { angleDiff, clamp, type Rect, rectContains } from '../../../shared/math';
import type { Pen } from '../../../shared/world/grounds';
import type { Vehicle } from '../entities';
import type { World } from '../world';

/** How far (m) it wanders from where it was found before turning back. */
const RANGE = 24;
/** A walk's throttle: a slow amble. */
const AMBLE = 0.22;
/** How often a walk heads for the viewing barrier. */
const TO_VISITORS = 0.25;

/** `pen`: the zoo pen it was found in: it turns back at the edge of the ground it roams. */
interface Graze { hx: number; hy: number; t: number; walk: boolean; heading: number; pen?: Pen }
const state = new WeakMap<Vehicle, Graze>();
/** Ridden or led since it last grazed: left standing, it stays put this long (s) before it wanders,
 *  so whoever just got off (or let it go) can get back on. (Others start at a random point.) */
const LEFT_STANDING = [8, 14] as const;
const handled = new WeakSet<Vehicle>();
/** The pen each animal was first found in, kept after it's ridden out (a works won't buy its own). */
const first = new WeakMap<Vehicle, Pen>();
export const firstPen = (v: Vehicle): Pen | undefined => first.get(v);
const found = (w: World, v: Vehicle): Pen | undefined => {
  const p = penAt(w, v.body.x, v.body.y);
  if (p && !v.owner && !first.has(v)) first.set(v, p);
  return p;
};

/** How near the edge of its ground (m) a penned animal turns back toward the middle. */
const EDGE = 1;

const penAt = (w: World, x: number, y: number): Pen | undefined => {
  for (const g of w.city.grounds ?? []) for (const p of g.pens) if (rectContains(p.rect, x, y)) return p;
  return undefined;
};

const nearEdge = (v: Vehicle, r: Rect) => !rectContains(r, v.body.x, v.body.y, -EDGE);
const toMiddle = (v: Vehicle, r: Rect) => Math.atan2((r.y0 + r.y1) / 2 - v.body.y, (r.x0 + r.x1) / 2 - v.body.x);

/** A penned animal's next heading: back toward the middle from the edge, else now and then to the
 *  visitors, else anywhere. */
function penHeading(w: World, v: Vehicle, p: Pen): number {
  if (nearEdge(v, p.roam)) return toMiddle(v, p.roam) + w.rng.range(-0.6, 0.6);
  if (w.rng.chance(TO_VISITORS)) return p.face + w.rng.range(-0.35, 0.35);
  return w.rng.range(-Math.PI, Math.PI);
}

/** Whether this animal is grazing (left to itself): it moves under its own power. */
export const grazing = (v: Vehicle): boolean => !!v.spec.grazes && !v.wrecked && !v.seats[0] && !v.calledBy && !v.ledBy && !v.scripted;

export function graze(w: World, v: Vehicle, dt: number): void {
  let g = state.get(v);
  if (!g) {
    const t = handled.delete(v) ? w.rng.range(LEFT_STANDING[0], LEFT_STANDING[1]) : w.rng.range(0, 6);
    state.set(v, (g = { hx: v.body.x, hy: v.body.y, t, walk: false, heading: v.body.angle, pen: found(w, v) }));
  }
  g.t -= dt;
  // Walking out of its ground: stop there (at the barrier, it stands facing the visitors), and set
  // off the other way next time.
  if (g.pen && g.walk && nearEdge(v, g.pen.roam) && Math.abs(angleDiff(v.body.angle, toMiddle(v, g.pen.roam))) > 1.2) { g.walk = true; g.t = 0; }
  if (g.t <= 0) {
    g.walk = !g.walk && w.rng.chance(0.55);
    g.t = g.walk ? w.rng.range(2, 6) : w.rng.range(5, 14);
    // Strayed too far: the next walk heads back toward home ground (in a pen, its middle).
    const away = Math.hypot(v.body.x - g.hx, v.body.y - g.hy);
    g.heading = g.pen ? penHeading(w, v, g.pen)
      : away > RANGE ? Math.atan2(g.hy - v.body.y, g.hx - v.body.x) + w.rng.range(-0.5, 0.5) : w.rng.range(-Math.PI, Math.PI);
  }
  v.ctl.sprint = false;
  v.ctl.handbrake = false;
  if (!g.walk) { v.ctl.throttle = 0; v.ctl.steer = 0; return; }
  v.ctl.steer = clamp(angleDiff(v.body.angle, g.heading) * 1.5, -1, 1);
  v.ctl.throttle = AMBLE;
}

/** An animal out of its pen for good (a zoo's escape, game/zoo/zooEscape.ts): it grazes round home
 *  (`hx`, `hy`) like any loose livestock, and nothing puts it back. */
export function turnLoose(v: Vehicle, hx: number, hy: number): void {
  state.set(v, { hx, hy, t: 0, walk: true, heading: Math.atan2(hy - v.body.y, hx - v.body.x) });
}

/** A zoo animal never leaves its pen: bolting, shoved or pushed, it's put back inside the fence. */
export function keepPenned(w: World, v: Vehicle): void {
  if (!v.spec.grazes) return;
  // Ridden or led (a ranch's horse taken out of its paddock): it forgets its pen, and its home
  // ground is wherever it's next left standing.
  if (v.seats[0] || v.calledBy || v.ledBy) { state.delete(v); handled.add(v); return; }
  let g = state.get(v);
  if (!g) state.set(v, (g = { hx: v.body.x, hy: v.body.y, t: 0, walk: false, heading: v.body.angle, pen: found(w, v) }));
  const r = g.pen?.rect;
  if (!r) return;
  const m = Math.min(1.2, v.spec.width / 2 + 0.2);
  const x = clamp(v.body.x, r.x0 + m, r.x1 - m), y = clamp(v.body.y, r.y0 + m, r.y1 - m);
  if (x === v.body.x && y === v.body.y) return;
  v.body.x = x; v.body.y = y;
  v.body.vx *= -0.2; v.body.vy *= -0.2;
}
