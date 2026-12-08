// Tactical queries are conservative samples. Physical weapon traces still resolve every attack.
import { pedTop } from '../../../shared/sim/aimRay';
import { stanceDrop, stanceOf, HEAD_GAP } from '../../../shared/sim/combatStance';
import { targetPoint } from '../../../shared/sim/combatTrace';
import { hitPedRegions } from '../../../shared/sim/hitRegions';
import { muzzleAt, hasMuzzle } from '../../../shared/sim/gunHold';
import { WEAPONS } from '../../../shared/packs';
import { poseOf } from '../combat/lean';
import { solidHit } from '../combat/shotObstacles';
import type { Ped } from '../entities';
import type { World } from '../world';
export interface Pt { x: number; y: number; alt?: number }
const floor = (w: World, s: Pt) => w.statics.groundAt(s.x, s.y) + (s.alt ?? 0);
const openLine = (w: World, a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, skip = 0) => {
  const t = solidHit(w, a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, skip);
  return t === null || t >= 1 - 1e-6;
};
export function combatPoint(w: World, t: Ped) {
  const p = poseOf(t);
  return targetPoint({ kind: 'ped', id: t.id, pose: { ...t.body, foot: floor(w, t.body), crouched: p.crouch,
    side: p.side, hug: p.hug, down: t.down > 0, neutral: !!t.spec.rover } });
}
function origin(w: World, from: Pt, to: Pt, shooter?: Ped) {
  const spec = shooter && WEAPONS[shooter.weapons[shooter.wi]?.w];
  const yaw = Math.atan2(to.y - from.y, to.x - from.x);
  const m = spec && hasMuzzle(spec) ? muzzleAt(spec, true, from.x, from.y, floor(w, from), yaw)
    : { ...from, z: floor(w, from) + 1.2 };
  m.z -= shooter ? stanceDrop(stanceOf(shooter)) : 0;
  // Refuse a barrel starting beyond cover, just as the actual firing origin is clipped.
  return openLine(w, { x: from.x, y: from.y, z: m.z }, m) ? m : { x: from.x, y: from.y, z: m.z };
}
/** Height-aware firing lane. Same-faction bodies in front are a reason to hold fire, not shoot through. */
export function clearShot(w: World, from: Pt, to: Pt, target?: Ped, shooter?: Ped): boolean {
  const end = target ? combatPoint(w, target) : { ...to, z: floor(w, to) + 1.2 };
  const start = origin(w, from, end, shooter);
  if (!openLine(w, start, end, target?.vehicle)) return false;
  if (!shooter) return true;
  const dx = end.x - start.x, dy = end.y - start.y, dz = end.z - start.z;
  let friend = false;
  w.pedHash.query((start.x + end.x) / 2, (start.y + end.y) / 2, Math.hypot(dx, dy) / 2 + 2, o => {
    if (friend || o === shooter || o === target || o.dead || o.vehicle || o.faction !== shooter.faction) return;
    const pose = poseOf(o);
    const hit = hitPedRegions(start.x, start.y, start.z, dx, dy, dz, { ...o.body, foot: floor(w, o.body),
      crouched: pose.crouch, side: pose.side, hug: pose.hug, down: o.down > 0, neutral: !!o.spec.rover });
    if (hit && hit.t < 0.98) friend = true;
  });
  return !friend;
}
/** Both head and torso, including shoulders, must be screened from this threat's current gun height. */
export function hidesFrom(w: World, hide: Pt, threat: Ped, crouch = false): boolean {
  const from = origin(w, threat.body, hide, threat), h = floor(w, hide), drop = stanceDrop(crouch);
  const yaw = Math.atan2(hide.y - from.y, hide.x - from.x), rx = -Math.sin(yaw), ry = Math.cos(yaw);
  for (const z of [pedTop(false) - 0.08 - drop, 1.2 - drop]) for (const side of [-0.25, 0.25]) {
    if (openLine(w, from, { x: hide.x + rx * side, y: hide.y + ry * side, z: h + z })) return false;
  }
  return true;
}
/** A same-height direct route with room for the existing horizontal character radius. */
export function standable(w: World, s: Pt): boolean {
  if (w.map.isWater(s.x, s.y) || w.statics.headroomAt(s.x, s.y, s.alt ?? 0, 0.4) < pedTop(false) + HEAD_GAP) return false;
  const probe = { x: s.x, y: s.y };
  if (w.statics.resolveCircle(probe, 0.4, s.alt ?? 0, false)) return false;
  if ((s.alt ?? 0) > 0.1 && solidHit(w, s.x, s.y, floor(w, s) + .05, 0, 0, -.15) === null) return false;
  // Include moving vehicles: they are not valid places to stand even though they aren't chosen as cover.
  return solidHit(w, s.x, s.y, floor(w, s) + .3, 0.01, 0, 0) === null;
}
export function walkClear(w: World, a: Pt, b: Pt): boolean {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), rx = -dy / (d || 1), ry = dx / (d || 1);
  for (const side of [-.4, 0, .4]) for (const h of [.25, 1.2]) {
    if (!openLine(w, { x: a.x + rx * side, y: a.y + ry * side, z: floor(w, a) + h },
      { x: b.x + rx * side, y: b.y + ry * side, z: floor(w, b) + h })) return false;
  }
  for (let i = 1, n = Math.max(1, Math.ceil(d)); i <= n; i++) {
    if (!standable(w, { x: a.x + dx * i / n, y: a.y + dy * i / n, alt: b.alt })) return false;
  }
  return true;
}
