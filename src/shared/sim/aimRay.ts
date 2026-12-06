// Shots that take the aim's pitch (free aim at eye level): the server's hit check (server combat/fire.ts)
// and the crosshair (client game/freeAim.ts) follow the same ray, so a shot lands under the crosshair.
// Heights are over the ground (or the floor you're on); a ray runs from (x0, y0, z0) by (dx, dy, dz).
import type { StaticWorld } from '../world/collision';
import { WORLD } from '../world/worldSpec';

/** The steepest you can aim up or down (rad): nearly straight, never over. */
export const AIM_PITCH = 1.4;
/** How tall someone standing is to a shot, and someone lying down (m, at the world's ped scale). */
export const pedTop = (down: boolean): number => (down ? 0.6 : 1.95) * (WORLD.pedScale ?? 1.55);
/** The ray's run over the ground for a horizontal step of this (m) is tested at one height. */
const PIECE = 0.5;

/** A shot `range` m long from (x0, y0, z0) along `yaw`, tipped down by `pitch` (rad): its run. */
export function shotRay(yaw: number, pitch: number, range: number): { dx: number; dy: number; dz: number } {
  const flat = Math.cos(pitch) * range;
  return { dx: Math.cos(yaw) * flat, dy: Math.sin(yaw) * flat, dz: -Math.sin(pitch) * range };
}

/** Where along the ray (0..1) it first meets a wall, a building, anything solid, a roof from above
 *  or the ground; null when clear. A level ray is the plain raycast; a tipped one is tested a short
 *  piece at a time at its lowest height in that piece (what's lower than that, it passes over). */
export function wallHit(s: StaticWorld, x0: number, y0: number, z0: number, dx: number, dy: number, dz: number): number | null {
  if (Math.abs(dz) < 0.02) return s.raycast(x0, y0, x0 + dx, y0 + dy, Math.max(0.05, z0))?.t ?? null;
  // Down into the ground.
  const ground = dz < 0 ? z0 / -dz : Infinity;
  const end = Math.min(1, ground);
  const zAt = (t: number) => Math.max(0.05, z0 + dz * t);
  const n = Math.max(1, Math.ceil((Math.hypot(dx, dy) * end) / PIECE));
  // Nothing taller than its lowest point: no wall in the way (the usual case, quickly). Aimed down,
  // the roofs under it still count (the one you stand on, one lower down).
  const first = s.raycast(x0, y0, x0 + dx * end, y0 + dy * end, zAt(dz < 0 ? end : 0));
  const k0 = first ? Math.floor(first.t * n) : n;
  for (let k = dz < 0 ? 0 : k0; k < n; k++) {
    const ta = (k / n) * end, tb = ((k + 1) / n) * end;
    if (k >= k0) {
      const h = s.raycast(x0 + dx * ta, y0 + dy * ta, x0 + dx * tb, y0 + dy * tb, zAt(dz < 0 ? tb : ta));
      if (h) return ta + h.t * (tb - ta);
    }
    if (dz < 0) {
      const floor = s.floorAt(x0 + dx * tb, y0 + dy * tb);
      if (floor > 0 && z0 + dz * tb < floor) return Math.max(ta, (floor - z0) / dz);
    }
  }
  return ground <= 1 ? ground : null;
}

/** Of the stretch `lo..hi` along the ray, the first point between heights `bottom` and `top`. */
function heightIn(z0: number, dz: number, bottom: number, top: number, lo: number, hi: number): number | null {
  if (Math.abs(dz) > 1e-9) {
    const t1 = (bottom - z0) / dz, t2 = (top - z0) / dz;
    lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
  } else if (z0 < bottom || z0 > top) return null;
  return lo <= hi ? lo : null;
}

/** Where along the ray (0..1) it first meets an upright cylinder (someone: `r` round, feet to head
 *  `bottom..top`), coming in at its side, its top or from inside; null if it misses. */
export function hitCylinder(x0: number, y0: number, z0: number, dx: number, dy: number, dz: number,
  cx: number, cy: number, r: number, bottom: number, top: number): number | null {
  const fx = x0 - cx, fy = y0 - cy, a = dx * dx + dy * dy, c = fx * fx + fy * fy - r * r;
  if (a < 1e-12) return c <= 0 ? heightIn(z0, dz, bottom, top, 0, 1) : null;
  const b = fx * dx + fy * dy, disc = b * b - a * c;
  if (disc < 0) return null;
  const s = Math.sqrt(disc);
  return heightIn(z0, dz, bottom, top, Math.max(0, (-b - s) / a), Math.min(1, (-b + s) / a));
}

/** As hitCylinder, for a box turned `angle` on the ground, `hl` × `hw` half its length and width
 *  (a vehicle: its floor to its roof). */
export function hitBox(x0: number, y0: number, z0: number, dx: number, dy: number, dz: number,
  o: { x: number; y: number; angle: number; hl: number; hw: number }, bottom: number, top: number): number | null {
  const c = Math.cos(o.angle), s = Math.sin(o.angle);
  const rx = x0 - o.x, ry = y0 - o.y;
  const p = [rx * c + ry * s, -rx * s + ry * c], d = [dx * c + dy * s, -dx * s + dy * c], h = [o.hl, o.hw];
  let lo = 0, hi = 1;
  for (let i = 0; i < 2; i++) {
    if (Math.abs(d[i]) < 1e-9) { if (Math.abs(p[i]) > h[i]) return null; continue; }
    const t1 = (-h[i] - p[i]) / d[i], t2 = (h[i] - p[i]) / d[i];
    lo = Math.max(lo, Math.min(t1, t2)); hi = Math.min(hi, Math.max(t1, t2));
    if (lo > hi) return null;
  }
  return heightIn(z0, dz, bottom, top, lo, hi);
}
