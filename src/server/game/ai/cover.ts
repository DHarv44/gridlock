// Finding cover for a gun fight (ai/combat.ts): a spot a few steps off that the target can't see
// (behind a parked car, or round a wall's corner), with a peek spot beside it to fire from.
import type { Ped, Vehicle } from '../entities';
import type { World } from '../world';
import { rayVehicle } from '../combat/fire';

export interface Pt { x: number; y: number }
export interface Cover { hide: Pt; peek: Pt }

/** A vehicle slower than this (m/s) counts as cover. */
const PARKED = 1;
/** How far beside the hide spot the peek spot can be (m), in steps. */
const PEEKS = [1, 1.6, 2.3];
/** Ped radius kept clear of walls at a spot (m). */
const ROOM = 0.4;
/** Cover no nearer them than this (m): not right on top of who you're hiding from. */
const MIN_AWAY = 4;

function parked(v: Vehicle): boolean {
  return Math.hypot(v.body.vx, v.body.vy) < PARKED && v.body.alt < 1;
}

/** The first parked vehicle across the line a→b, if any. */
function carAcross(w: World, a: Pt, b: Pt): Vehicle | null {
  const dx = b.x - a.x, dy = b.y - a.y;
  let hit: Vehicle | null = null;
  w.vehHash.query((a.x + b.x) / 2, (a.y + b.y) / 2, Math.hypot(dx, dy) / 2 + 8, (v) => {
    if (!hit && parked(v) && rayVehicle(a.x, a.y, dx, dy, v) !== null) hit = v;
  });
  return hit;
}

/** A shot from `from` to `to` would get there: no wall and no parked car in between. `t`: who's
 *  at `to` (their own car doesn't count). */
export function clearShot(w: World, from: Pt, to: Pt, t?: Ped): boolean {
  if (w.statics.raycast(from.x, from.y, to.x, to.y, 1.2)) return false;
  const car = carAcross(w, from, to);
  return !car || car.id === t?.vehicle;
}

/** Room to stand at `s` (not in a wall, not in the water). */
function standable(w: World, s: Pt): boolean {
  if (w.map.isWater(s.x, s.y)) return false;
  const probe = { x: s.x, y: s.y };
  return w.statics.resolveCircle(probe, ROOM, 0, false) === null;
}

/** A peek spot beside `hide`, across the line to the target, with a clear shot (or null). */
function peekFrom(w: World, hide: Pt, pos: Pt, t: Ped): Pt | null {
  const dx = pos.x - hide.x, dy = pos.y - hide.y, d = Math.hypot(dx, dy) || 1;
  const nx = -dy / d, ny = dx / d;
  for (const s of PEEKS) {
    for (const side of [1, -1]) {
      const peek = { x: hide.x + nx * s * side, y: hide.y + ny * s * side };
      if (!standable(w, peek) || w.statics.raycast(hide.x, hide.y, peek.x, peek.y, 1.2)) continue;
      if (clearShot(w, peek, pos, t)) return peek;
    }
  }
  return null;
}

/**
 * The nearest cover within `reach` of `p` from someone at `pos` (`range`: no farther from them than
 * the gun reaches), or null. Tries behind each parked car near, then a ring of spots round `p`.
 */
export function coverNear(w: World, p: Ped, pos: Pt, range: number, reach: number): Cover | null {
  const t = w.peds.get(p.ai!.target);
  if (!t) return null;
  const me = p.body;
  const cands: Pt[] = [];
  w.vehiclesNear(me.x, me.y, reach, (v) => {
    if (!parked(v) || v.id === t.vehicle) return;
    // Straight behind it from them: the car's half-depth along that line, and a step.
    const b = v.body, ux0 = b.x - pos.x, uy0 = b.y - pos.y, ud = Math.hypot(ux0, uy0) || 1;
    const ux = ux0 / ud, uy = uy0 / ud, c = Math.cos(b.angle), s = Math.sin(b.angle);
    const depth = Math.abs(ux * c + uy * s) * v.spec.length / 2 + Math.abs(-ux * s + uy * c) * v.spec.width / 2;
    cands.push({ x: b.x + ux * (depth + 0.7), y: b.y + uy * (depth + 0.7) });
  });
  // Round a corner: spots round you out of their sight.
  for (const r of [2, 4, 6]) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      cands.push({ x: me.x + Math.cos(a) * r, y: me.y + Math.sin(a) * r });
    }
  }
  // Nearest first: the first that works is the one.
  const walk = (h: Pt) => Math.hypot(h.x - me.x, h.y - me.y);
  cands.sort((a, b) => walk(a) - walk(b));
  for (const hide of cands) {
    const away = Math.hypot(hide.x - pos.x, hide.y - pos.y);
    if (walk(hide) > reach || away > range || away < MIN_AWAY) continue;
    if (!standable(w, hide) || w.statics.raycast(me.x, me.y, hide.x, hide.y, 1.2)) continue;
    if (clearShot(w, hide, pos, t)) continue; // they'd see you there
    const peek = peekFrom(w, hide, pos, t);
    if (peek) return { hide, peek };
  }
  return null;
}
