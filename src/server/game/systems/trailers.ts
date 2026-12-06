// Articulated trailers: swing behind the tractor (shared/sim/trailer.ts, as the client predicts
// them), stop or drag the rig against walls, shove cars, flatten people.
import { flies } from '../../../shared/sim/kinds';
import { PED_RADIUS, stepTrailer, trailerBraking, trailerCentre, trailerFold } from '../../../shared/sim/physics';
import { wrapAngle } from '../../../shared/math';
import { obbVsCircle } from '../../../shared/world/collision';
import { damagePed, wallCrash } from '../combat/damage';
import type { Vehicle } from '../entities';
import type { World } from '../world';
import { untouchable } from '../../../shared/kids';

export function updateTrailers(w: World, dt: number): void {
  for (const v of w.vehicles.values()) {
    const t = v.spec.trailer;
    if (!t) continue;
    if (v.plannedTrailer !== undefined) {
      // A yard shunt (ai/freightExit.ts) lays the trailer where it planned it.
      v.trailer = v.plannedTrailer;
      delete v.plannedTrailer;
    } else {
      const vx = v.body.vx, vy = v.body.vy;
      // With its mass, braking on the rig's own surface (as the client predicts it).
      const motion = (v.trailerMotion ??= { rate: 0, vx: 0, vy: 0, at: NaN });
      const step = stepTrailer(v.body, v.spec, v.trailer, dt, w.statics, { motion, braking: trailerBraking(v.body, v.ctl), surface: v.surface ?? 0 });
      v.trailer = step.angle;
      // The trailer's corner into a wall dents the rig like the cab's would.
      if (step.wall) wallCrash(w, v, step.wall, vx, vy);
      jackknife(w, v, step.bound, step.folded);
    }
    const ctr = trailerCentre(v.body, v.spec, v.trailer);
    shove(w, v, ctr.x, ctr.y, Math.cos(v.trailer), Math.sin(v.trailer), t.length / 2, t.width / 2);
  }
}

/** Folded hard against the tractor (shared/sim/trailer.ts), backed into the stop (the rig binds) or
 *  slammed into it at speed (a jackknife on a slick road): the trailer's nose dents the cab, and the
 *  driver hears about it once per fold. */
function jackknife(w: World, v: Vehicle, bound: boolean, hit: boolean): void {
  const folded = Math.abs(wrapAngle(v.trailer - v.body.angle)) >= trailerFold(v.spec) - 0.02;
  if (!folded) { v.jackknifed = false; return; }
  if (v.jackknifed || !(bound || (hit && Math.hypot(v.body.vx, v.body.vy) > 3))) return;
  v.jackknifed = true;
  v.hp = Math.max(1, v.hp - v.spec.hp * 0.02);
  const pl = v.seats[0] ? w.peds.get(v.seats[0])?.player : undefined;
  if (pl) w.notify('info', 'Jackknifed. Pull forward to straighten it out.', pl);
}

/** Pushes cars and people out of the trailer's box; a fast-swinging trailer knocks people down. */
function shove(w: World, v: Vehicle, x: number, y: number, c: number, s: number, hl: number, hw: number): void {
  const speed = Math.hypot(v.body.vx, v.body.vy);
  w.vehHash.query(x, y, hl + 6, (o) => {
    if (o === v || (flies(o.spec) && o.body.alt > 2)) return;
    // Treat the other vehicle as a circle of its half-width at a few points along its length.
    const oc = Math.cos(o.body.angle), os = Math.sin(o.body.angle);
    for (const k of [-0.35, 0, 0.35]) {
      const px = o.body.x + oc * o.spec.length * k, py = o.body.y + os * o.spec.length * k;
      const h = obbVsCircle(x, y, c, s, hl, hw, { x: px, y: py, r: o.spec.width / 2 });
      if (!h) continue;
      o.body.x -= h.nx * h.depth; o.body.y -= h.ny * h.depth;
      o.body.vx -= h.nx * Math.min(6, speed * 0.4); o.body.vy -= h.ny * Math.min(6, speed * 0.4);
    }
  });
  w.pedHash.query(x, y, hl + 2, (p) => {
    if (p.vehicle || p.dead || p.jumpT > 0) return;
    const h = obbVsCircle(x, y, c, s, hl, hw, { x: p.body.x, y: p.body.y, r: PED_RADIUS });
    if (!h) return;
    p.body.x -= h.nx * h.depth; p.body.y -= h.ny * h.depth;
    if (speed > (p.player ? 7 : 5) && !untouchable(p.spec)) {
      p.down = Math.max(p.down, 1.2);
      damagePed(w, p, speed * speed * 0.3, v.seats[0], { vehicle: true });
    }
  });
}
