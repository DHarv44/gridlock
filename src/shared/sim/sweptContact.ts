// Continuous vehicle contacts over one physics step. Oriented footprints are
// held at their end-of-step heading while their centers follow their recorded
// motion. Ordinary overlaps stay on the cheap static SAT path; this is only
// queried for nearby moving pairs that might cross between simulation ticks.
import type { Obb } from './dynamic';

export interface SweptHit { t: number; nx: number; ny: number }

/** Earliest entry of two moving boxes. Null when their swept footprints miss.
 * Normal points from b to a, as vehicleContact does. No arrays or allocations
 * inside the four-axis separating-axis sweep. Both starts must be non-overlap. */
export function sweptVehicleContact(
  a: Obb, a0x: number, a0y: number,
  b: Obb, b0x: number, b0y: number,
): SweptHit | null {
  const vx = a.x - a0x - (b.x - b0x);
  const vy = a.y - a0y - (b.y - b0y);
  if (vx * vx + vy * vy < 1e-10) return null;
  const ca = Math.cos(a.angle), sa = Math.sin(a.angle);
  const cb = Math.cos(b.angle), sb = Math.sin(b.angle);
  const dx = a0x - b0x, dy = a0y - b0y;
  let entry = 0, exit = 1, nx = 0, ny = 0;
  let initiallySeparated = false;
  for (let i = 0; i < 4; i++) {
    const ax = i === 0 ? ca : i === 1 ? -sa : i === 2 ? cb : -sb;
    const ay = i === 0 ? sa : i === 1 ? ca : i === 2 ? sb : cb;
    const radius =
      a.hl * Math.abs(ca * ax + sa * ay) + a.hw * Math.abs(-sa * ax + ca * ay) +
      b.hl * Math.abs(cb * ax + sb * ay) + b.hw * Math.abs(-sb * ax + cb * ay);
    const at = dx * ax + dy * ay;
    const speed = vx * ax + vy * ay;
    if (Math.abs(at) >= radius - 1e-7) initiallySeparated = true;
    if (Math.abs(speed) < 1e-10) {
      if (Math.abs(at) >= radius) return null;
      continue;
    }
    const first = (-radius - at) / speed;
    const second = (radius - at) / speed;
    const lo = Math.min(first, second), hi = Math.max(first, second);
    if (lo > entry) {
      entry = lo;
      // At first touch the moving box approaches from the opposite
      // direction to relative velocity on this separating axis.
      const sign = speed > 0 ? -1 : 1;
      nx = ax * sign; ny = ay * sign;
    }
    if (hi < exit) exit = hi;
    if (entry > exit) return null;
  }
  if (!initiallySeparated || entry >= 1 || entry < 0 || exit <= entry || (nx === 0 && ny === 0)) return null;
  return { t: entry, nx, ny };
}

/** Client-side companion for a vehicle whose current displayed pose and
 * velocity are known, but whose previous tick pose is not. Use the same
 * relative-motion sweep as the server: a moving target is not a stationary
 * wall. This is only called for nearby predicted contacts, not all traffic.
 *
 * Velocity is in world meters/second; the target's estimated start is one
 * fixed physics tick behind its current displayed pose. */
export function sweptAgainstMovingVehicle(
  moving: Obb, startX: number, startY: number,
  target: Obb, dt: number,
): SweptHit | null {
  const fromX = target.x - (target.vx ?? 0) * dt;
  const fromY = target.y - (target.vy ?? 0) * dt;
  return sweptVehicleContact(moving, startX, startY, target, fromX, fromY);
}
