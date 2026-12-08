// The same straight-projectile contact and range budget for authority and nominal camera preview.
import type { WeaponSpec } from '../packs';
import type { StaticWorld } from '../world/collision';
import { traceShot, type ShotTarget, type ShotImpact } from './combatTrace';
import { flightSolid } from './flightTrace';
import type { LobBody } from './lob';

export function projectileLife(spec: WeaponSpec): number {
  const pr = spec.projectile!;
  return pr.arc ? Math.max(1, spec.range / pr.speed + 1.5) : spec.range / pr.speed;
}
/** A finite point sweep. Move to contact (just outside solids so blast occlusion starts outside). */
export function stepStraight(b: LobBody, dt: number, world: StaticWorld, targets: Iterable<ShotTarget>): ShotImpact {
  const r = { x: b.x, y: b.y, z: b.z + world.groundAt(b.x, b.y), dx: b.vx * dt, dy: b.vy * dt, dz: b.vz * dt };
  const hit = traceShot(r, flightSolid(world, r)?.t ?? null, targets);
  const t = hit.kind === 'wall' || hit.kind === 'vehicle' ? Math.max(0, hit.t - 0.01 / Math.max(0.01, Math.hypot(r.dx, r.dy, r.dz))) : hit.t;
  b.x += r.dx * t; b.y += r.dy * t;
  b.z = Math.max(0, r.z + r.dz * t - world.groundAt(b.x, b.y));
  return hit;
}
