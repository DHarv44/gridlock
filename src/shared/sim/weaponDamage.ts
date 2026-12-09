// Distance and region tuning is content-owned. Every hitscan camera uses this same calculation.
import type { WeaponSpec } from '../packs/types';
import { REGION, REGION_DAMAGE, type HitRegion } from './hitRegions';
export function rangeDamageScale(spec: WeaponSpec, distance: number): number {
  if (!Number.isFinite(distance) || distance < 0 || distance > spec.range + 1e-6) return 0;
  const b = spec.ballistics;
  if (!b || spec.range <= b.fullDamage) return 1;
  const t = Math.max(0, Math.min(1, (distance - b.fullDamage) / (spec.range - b.fullDamage)));
  return 1 + (Math.max(0, Math.min(1, b.minimum)) - 1) * t;
}
export function impactDamage(spec: WeaponSpec, region: HitRegion, distance: number): number {
  const scale = region === REGION.head ? spec.ballistics?.head ?? REGION_DAMAGE[region]
    : region === REGION.extremity ? spec.ballistics?.limb ?? REGION_DAMAGE[region] : REGION_DAMAGE[region];
  return Math.max(0, spec.damage * scale * rangeDamageScale(spec, distance));
}
