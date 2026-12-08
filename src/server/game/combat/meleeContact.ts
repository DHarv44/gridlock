// Melee uses the shared crouch/lean volumes and an obstructed contact lane, not map distance alone.
import { pedVolumes, hitPedRegions, type HitPose } from '../../../shared/sim/hitRegions';
import { poseDrop } from '../../../shared/sim/combatPose';
import { poseOf } from './lean';
import { solidHit } from './shotObstacles';
import type { Ped } from '../entities';
import type { World } from '../world';

export function meleeOrigin(w: World, p: Ped, stomp = false): { x: number; y: number; z: number } {
  const pose = poseOf(p), a = p.body.angle;
  return { x: p.body.x - Math.sin(a) * pose.side, y: p.body.y + Math.cos(a) * pose.side,
    z: w.statics.groundAt(p.body.x, p.body.y) + p.body.alt + (stomp ? 0.3 : 1.1 - poseDrop(pose)) };
}
export function meleeTarget(w: World, o: Ped): HitPose {
  const pose = poseOf(o);
  return { x: o.body.x, y: o.body.y, foot: w.statics.groundAt(o.body.x, o.body.y) + o.body.alt,
    angle: o.body.angle, crouched: pose.crouch, side: pose.side, hug: pose.hug, down: o.down > 0, neutral: !!o.spec.rover };
}
export function meleeCenter(w: World, o: Ped): { x: number; y: number } {
  const pose = poseOf(o);
  return { x: o.body.x - Math.sin(o.body.angle) * pose.side, y: o.body.y + Math.cos(o.body.angle) * pose.side };
}
/** A small vertical contact band, not skeletal weapon collision. No extra regional damage bonus. */
export function meleeClear(w: World, p: Ped, o: Ped, stomp = false): boolean {
  if (p.vehicle || o.vehicle) return false;
  const from = meleeOrigin(w, p, stomp), target = meleeTarget(w, o), center = meleeCenter(w, o);
  let bottom = Infinity, top = -Infinity;
  pedVolumes(target, v => { bottom = Math.min(bottom, v.bottom); top = Math.max(top, v.top); });
  const low = Math.max(bottom + 0.01, from.z - 0.2), high = Math.min(top - 0.01, from.z + 0.2);
  if (low > high) return false;
  const dx = center.x - from.x, dy = center.y - from.y;
  // Center line must reach a damage volume before any static/vehicle obstacle; no punches through cars.
  const z = Math.max(low, Math.min(high, from.z));
  const hit = hitPedRegions(from.x, from.y, z, dx, dy, 0, target);
  if (!hit) return false;
  const block = solidHit(w, from.x, from.y, z, dx, dy, 0, p.vehicle);
  return block === null || block > hit.t + 1e-6;
}
