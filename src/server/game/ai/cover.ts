// Nearby same-floor shelter with a reachable firing position, revalidated as the threat/world moves.
import type { Ped, Vehicle } from '../entities';
import type { World } from '../world';
import { clearShot, hidesFrom, standable, walkClear, type Pt } from './coverGeometry';
export { clearShot } from './coverGeometry';
export type { Pt } from './coverGeometry';
export interface Cover { hide: Pt; peek: Pt; crouch?: boolean; vehicle?: number }
const PEEKS = [1, 1.6, 2.3], MIN_AWAY = 4;
const parked = (v: Vehicle) => Math.hypot(v.body.vx, v.body.vy) < 1 && v.burning < 0;
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
/** Reservations are derived from living combatants, so task/death/despawn cannot leak a slot. */
export function coverFree(w: World, p: Ped, hide: Pt, peek: Pt): boolean {
  let free = true;
  w.pedHash.query(hide.x, hide.y, 12, o => {
    if (!free || o === p || o.dead || o.down > 0 || o.vehicle || o.ai?.task !== 'attack') return;
    const c = o.ai.fight?.cover;
    if (c && Math.abs((c.hide.alt ?? 0) - (hide.alt ?? 0)) < 1 &&
      Math.min(dist(c.hide, hide), dist(c.peek, peek), dist(c.hide, peek), dist(c.peek, hide)) < .9) free = false;
  });
  return free;
}
function safe(w: World, h: Pt): boolean {
  for (const f of w.fires.values()) if (Math.abs((f.z ?? 0) - (h.alt ?? 0)) < 2 && Math.hypot(f.x - h.x, f.y - h.y) < f.r + 1) return false;
  let safe = true;
  w.vehiclesNear(h.x, h.y, 5, v => { if (v.burning >= 0) safe = false; });
  return safe;
}
export function usableCover(w: World, p: Ped, t: Ped, c: Cover): boolean {
  if (c.vehicle && (!w.vehicles.has(c.vehicle) || !parked(w.vehicles.get(c.vehicle)!))) return false;
  return coverFree(w, p, c.hide, c.peek) && safe(w, c.hide) && standable(w, c.hide) && standable(w, c.peek) &&
    hidesFrom(w, c.hide, t, !!c.crouch) && clearShot(w, c.peek, t.body, t) && walkClear(w, c.hide, c.peek);
}
function peekFrom(w: World, p: Ped, hide: Pt, t: Ped): Pt | null {
  // A rise at the same spot is preferable to an unnecessary sidestep, when it really clears the gun.
  if (clearShot(w, hide, t.body, t) && coverFree(w, p, hide, hide)) return { ...hide };
  const dx = t.body.x - hide.x, dy = t.body.y - hide.y, d = Math.hypot(dx, dy) || 1;
  for (const s of PEEKS) for (const side of [1, -1]) {
    const peek = { x: hide.x - dy / d * s * side, y: hide.y + dx / d * s * side, alt: hide.alt };
    if (standable(w, peek) && coverFree(w, p, hide, peek) && walkClear(w, hide, peek) && clearShot(w, peek, t.body, t)) return peek;
  }
  return null;
}
export function coverNear(w: World, p: Ped, pos: Pt, range: number, reach: number): Cover | null {
  const t = w.peds.get(p.ai!.target);
  if (!t) return null;
  const me = p.body, cands: (Pt & { vehicle?: number })[] = [];
  w.vehiclesNear(me.x, me.y, reach, v => {
    if (!parked(v) || v.id === t.vehicle || Math.abs(v.body.alt - me.alt) > .25) return;
    const b = v.body, dx = b.x - pos.x, dy = b.y - pos.y, d = Math.hypot(dx, dy) || 1;
    const ux = dx / d, uy = dy / d, c = Math.cos(b.angle), s = Math.sin(b.angle);
    const depth = Math.abs(ux * c + uy * s) * v.spec.length / 2 + Math.abs(-ux * s + uy * c) * v.spec.width / 2;
    cands.push({ x: b.x + ux * (depth + .7), y: b.y + uy * (depth + .7), alt: me.alt, vehicle: v.id });
  });
  cands.push({ x: me.x, y: me.y, alt: me.alt });
  for (const r of [2, 4, 6]) for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    cands.push({ x: me.x + Math.cos(a) * r, y: me.y + Math.sin(a) * r, alt: me.alt });
  }
  cands.sort((a, b) => dist(a, me) - dist(b, me));
  // Bounded candidate set; no pathfinding or all-world scan on every shot.
  for (const hide of cands) {
    const away = dist(hide, pos);
    if (dist(hide, me) > reach || away > range || away < MIN_AWAY || !safe(w, hide) || !standable(w, hide) || !walkClear(w, me, hide)) continue;
    const standing = hidesFrom(w, hide, t);
    if (!standing && !hidesFrom(w, hide, t, true)) continue;
    const peek = peekFrom(w, p, hide, t);
    if (peek) return { hide, peek, crouch: !standing, vehicle: hide.vehicle };
  }
  return null;
}
