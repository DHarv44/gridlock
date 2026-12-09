// Shots that take the aim's pitch (free aim at eye level): the server's hit check (server combat/fire.ts)
// and the crosshair (client game/freeAim.ts) follow the same ray, so a shot lands under the crosshair.
// Heights are true heights: over the ground plus the ground's own height there (StaticWorld.groundAt:
// hills), so a ray is a straight line from (x0, y0, z0) by (dx, dy, dz) and so are the bodies it meets.
import type { StaticWorld } from '../world/collision';
import { WORLD } from '../world/worldSpec';

/** The steepest you can aim up or down (rad): nearly straight, never over. */
export const AIM_PITCH = 1.4;
/** Your eyes standing (m over your floor), how far ahead of the middle of your head, and how far
 *  they come down hugging cover: a shot aimed at eye level is fired along your line of sight from
 *  there (server combat/fire.ts), the first-person camera sits there (client render/seatView.ts). */
export const EYE = { h: 1.65, fwd: 0.12, hug: 0.22 } as const;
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
 *  or the ground; null when clear. `z0` is a true height (over the ground at its foot plus that
 *  ground's own height: `groundAt`), so the ray's a straight line over hills as well. */
export function wallHit(s: StaticWorld, x0: number, y0: number, z0: number, dx: number, dy: number, dz: number): number | null {
  if (s.terrain) return hillHit(s, x0, y0, z0, dx, dy, dz);
  const hit = flatHit(s, x0, y0, z0, dx, dy, dz);
  if (Math.abs(dz) < 1e-9) return hit;
  // Thin raised solids can be crossed vertically between the stepped height probes. Trace their
  // complete volumes, including undersides and tops; unlike roofs, placed beams are not floorAt.
  let first = hit;
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 24));
  for (let k = 0; k < n; k++) {
    if (first !== null && first < k / n) break;
    const ax = x0 + dx * k / n, ay = y0 + dy * k / n;
    const bx = x0 + dx * (k + 1) / n, by = y0 + dy * (k + 1) / n;
    s.near(Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by), b => {
      if (b.z0 === undefined) return;
      const box = b.o ? { x: b.o.cx, y: b.o.cy, angle: Math.atan2(b.o.uy, b.o.ux), hl: b.o.hl, hw: b.o.hw }
        : { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, angle: 0, hl: (b.x1 - b.x0) / 2, hw: (b.y1 - b.y0) / 2 };
      const t = hitBox(x0, y0, z0, dx, dy, dz, box, b.z0, b.h);
      if (t !== null && (first === null || t < first)) first = t;
    });
  }
  return first;
}

/** On level ground. A level ray is the plain raycast; a tipped one is tested a short piece at a
 *  time at its lowest height in that piece (what's lower than that, it passes over). */
function flatHit(s: StaticWorld, x0: number, y0: number, z0: number, dx: number, dy: number, dz: number): number | null {
  if (Math.abs(dz) < 0.02) return s.raycast(x0, y0, x0 + dx, y0 + dy, Math.max(0.05, z0), true, 0)?.t ?? null;
  // Down into the ground.
  const ground = dz < 0 ? z0 / -dz : Infinity;
  const end = Math.min(1, ground);
  const zAt = (t: number) => Math.max(0.05, z0 + dz * t);
  const n = Math.max(1, Math.ceil((Math.hypot(dx, dy) * end) / PIECE));
  // Nothing taller than its lowest point: no wall in the way (the usual case, quickly). Aimed down,
  // the roofs under it still count (the one you stand on, one lower down).
  const first = s.raycast(x0, y0, x0 + dx * end, y0 + dy * end, zAt(dz < 0 ? end : 0), true, 0);
  const k0 = first ? Math.floor(first.t * n) : n;
  for (let k = dz < 0 ? 0 : k0; k < n; k++) {
    const ta = (k / n) * end, tb = ((k + 1) / n) * end;
    if (k >= k0) {
      const h = s.raycast(x0 + dx * ta, y0 + dy * ta, x0 + dx * tb, y0 + dy * tb, zAt(dz < 0 ? tb : ta), true, 0);
      if (h) return ta + h.t * (tb - ta);
    }
    if (dz < 0) {
      const floor = s.floorAt(x0 + dx * tb, y0 + dy * tb);
      if (floor > 0 && z0 + dz * ta >= floor && z0 + dz * tb < floor) return Math.max(ta, (floor - z0) / dz);
    }
  }
  return ground <= 1 ? ground : null;
}

/** Over hills: the line's height over the ground is found at every piece's end, and it stops where
 *  it goes into the ground; each piece is tested for walls at the lower of its two ends. */
function hillHit(s: StaticWorld, x0: number, y0: number, z0: number, dx: number, dy: number, dz: number): number | null {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / PIECE));
  const over = (t: number) => z0 + dz * t - s.groundAt(x0 + dx * t, y0 + dy * t);
  const at = [over(0)];
  if (at[0] < 0) return 0;
  // Each piece's ends over the ground, till the line goes into it (`end`).
  let end = 1;
  for (let k = 1; k <= n; k++) {
    const h = over(k / n), prev = at[k - 1];
    if (h < 0) { end = (k - 1 + prev / (prev - h)) / n; at.push(0); break; }
    at.push(h);
  }
  const m = at.length - 1;
  // Nothing taller than its lowest point: no wall in the way (quickly); roofs under it still count.
  const first = s.raycast(x0, y0, x0 + dx * end, y0 + dy * end, Math.max(0.05, Math.min(...at)), true, 0);
  const k0 = first ? Math.max(0, Math.floor(first.t * end * n) - 1) : m;
  for (let k = 0; k < m; k++) {
    const ta = k / n, tb = Math.min(end, (k + 1) / n), la = at[k], lb = at[k + 1];
    if (k >= k0) {
      const h = s.raycast(x0 + dx * ta, y0 + dy * ta, x0 + dx * tb, y0 + dy * tb, Math.max(0.05, Math.min(la, lb)), true, 0);
      if (h) return ta + h.t * (tb - ta);
    }
    const floor = s.floorAt(x0 + dx * tb, y0 + dy * tb);
    if (floor > 0 && la >= floor && lb < floor) return la > lb ? ta + ((tb - ta) * Math.max(0, la - floor)) / (la - lb) : ta;
  }
  return end < 1 ? end : null;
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
