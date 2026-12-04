// What each hazard on the delivery run does (Paper Route's hazard.gd, one small verb a behaviour):
// cars drive their lane, cross at the crossroads, joggers come down the sidewalk, dogs chase you
// until they give up, tyres roll out across the street, mowers go to and fro on their lawn. A paper
// on one stuns it a moment, for points.
import { OBSTACLES, STREET } from './data';
import type { Hazard } from './street';

/** Steps a hazard `dt` seconds on, the bike at (bx, bs) going `v` m/s. */
export function stepHazard(h: Hazard, dt: number, bx: number, bs: number, v: number): void {
  const o = OBSTACLES[h.type];
  if (!h.awake) {
    const ahead = h.s - bs;
    const wake = o.notice ?? o.wake ?? Infinity;
    // A car coming up from behind starts out of sight, a way behind the bike, once it's level.
    if (o.startBehind !== undefined) { if (ahead > 0) return; h.s = bs - o.startBehind; }
    else if (ahead > wake) return;
    h.awake = true;
    h.timer = o.giveUp ?? 0;
  }
  if (h.stun > 0) { h.stun -= dt; return; }
  if (h.spent) return;
  const sp = o.speed ?? 0;
  h.phase += dt * sp * 2.4;
  switch (o.behaviour) {
    case 'drive': h.s += h.dir * sp * dt; break;
    case 'cross': h.x += h.dir * sp * dt; break;
    case 'walk': h.s -= sp * dt; break;
    case 'chase': {
      h.timer -= dt;
      if (h.timer <= 0) { h.spent = true; break; }
      // Dogs run where the bike will be in a moment, so they can catch a slow one.
      const dx = bx - h.x, ds = bs + v * 0.25 - h.s, d = Math.hypot(dx, ds);
      if (d > 0.05) { h.x += (dx / d) * sp * dt; h.s += (ds / d) * sp * dt; }
      break;
    }
    case 'roll':
      h.x += h.dir * sp * dt;
      if (h.x > STREET.farCurb + 8 || h.x < STREET.curb - 8) h.spent = true;
      break;
    case 'patrol':
      h.x += h.dir * sp * dt;
      if (h.x > h.band[1] || h.x < h.band[0]) { h.dir = -h.dir; h.x = Math.max(h.band[0], Math.min(h.band[1], h.x)); }
      break;
  }
}

/** Is a hazard out on the street right now (not waiting behind the bike or rolled away)? */
export const present = (h: Hazard) => (OBSTACLES[h.type].startBehind === undefined || h.awake) && !(h.spent && OBSTACLES[h.type].behaviour === 'roll');

/** Does something of radius r at (x, s) run into it? */
export function hits(h: Hazard, x: number, s: number, r: number): boolean {
  if (!present(h)) return false;
  const o = OBSTACLES[h.type], dx = Math.abs(x - h.x), ds = Math.abs(s - h.s);
  // A car is a box: its half-extents across the street and along it.
  if (o.box) return dx < o.box[0] + r * 0.6 && ds < o.box[1] + r * 0.6;
  return dx * dx + ds * ds < ((o.radius ?? 0.4) + r) ** 2;
}

/** A paper at (x, s) strikes it: the points it's worth (stunning it), or -1 for a miss. */
export function struck(h: Hazard, x: number, s: number): number {
  if (!hits(h, x, s, 0.25)) return -1;
  const o = OBSTACLES[h.type];
  if (o.stun) h.stun = o.stun;
  return o.points;
}
