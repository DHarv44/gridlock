// Articulated trailers: swing behind the tractor, scrape off buildings, shove cars, flatten people.
import { flies } from '../../../shared/sim/kinds';
import { PED_RADIUS, stepTrailer, trailerCentre, trailerFold } from '../../../shared/sim/physics';
import { wrapAngle } from '../../../shared/math';
import { obbVsAabb, obbVsCircle } from '../../../shared/world/collision';
import { damagePed } from '../combat/damage';
import type { Vehicle } from '../entities';
import type { World } from '../world';

/** Swings tried (radians, smallest first) to free a trailer caught on a wall: at most 8° a tick,
 *  so scraping never visibly snaps it; caught any harder, the rig stops instead. */
const NUDGES = [0.02, -0.02, 0.05, -0.05, 0.09, -0.09, 0.14, -0.14];

export function updateTrailers(w: World, dt: number): void {
  for (const v of w.vehicles.values()) {
    const t = v.spec.trailer;
    if (!t) continue;
    const before = v.trailer;
    v.trailer = v.plannedTrailer ?? stepTrailer(v.body, v.spec, v.trailer, dt);
    delete v.plannedTrailer;
    // Walls: the trailer swings off them about the hitch by the smallest amount that frees it and
    // scrapes along (a little drag). Only when no small swing frees it is the rig blocked.
    if (blocked(w, v, v.trailer)) {
      const free = NUDGES.map((d) => v.trailer + d).find((a) => !blocked(w, v, a));
      if (free !== undefined) {
        v.trailer = free;
        v.body.vx *= 0.995; v.body.vy *= 0.995;
      } else {
        v.trailer = before;
        v.body.vx *= 0.8; v.body.vy *= 0.8;
      }
    }
    jackknife(w, v);
    const ctr = trailerCentre(v.body, v.spec, v.trailer);
    shove(w, v, ctr.x, ctr.y, Math.cos(v.trailer), Math.sin(v.trailer), t.length / 2, t.width / 2);
  }
}

/** Backing a trailer folded hard against the tractor jams it: the rig stops going back, the
 *  trailer's nose dents the cab, and the driver hears about it once per fold. */
function jackknife(w: World, v: Vehicle): void {
  const folded = Math.abs(wrapAngle(v.trailer - v.body.angle)) >= trailerFold(v.spec) - 0.02;
  const back = v.body.vx * Math.cos(v.body.angle) + v.body.vy * Math.sin(v.body.angle) < -0.4;
  if (!folded) { v.jackknifed = false; return; }
  if (!back) return;
  v.body.vx *= 0.3; v.body.vy *= 0.3;
  if (v.jackknifed) return;
  v.jackknifed = true;
  v.hp = Math.max(1, v.hp - v.spec.hp * 0.02);
  const pl = v.seats[0] ? w.peds.get(v.seats[0])?.player : undefined;
  if (pl) w.notify('info', 'Jack-knifed. Pull forward to straighten it out.', pl);
}

/** Does the trailer at this heading overlap a building or solid obstacle? */
function blocked(w: World, v: Vehicle, angle: number): boolean {
  const t = v.spec.trailer!;
  const ctr = trailerCentre(v.body, v.spec, angle);
  const c = Math.cos(angle), s = Math.sin(angle);
  const hl = t.length / 2, hw = t.width / 2;
  let hit = false;
  w.statics.near(ctr.x - hl - 1, ctr.y - hl - 1, ctr.x + hl + 1, ctr.y + hl + 1, (box) => {
    if (!hit && box.h > 0.5 && obbVsAabb(ctr.x, ctr.y, c, s, hl, hw, box)) hit = true;
  });
  return hit;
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
    if (speed > (p.player ? 7 : 5)) {
      p.down = Math.max(p.down, 1.2);
      damagePed(w, p, speed * speed * 0.3, v.seats[0], { vehicle: true });
    }
  });
}
