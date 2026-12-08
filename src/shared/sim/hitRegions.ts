// Stable gameplay hit volumes, shared by authoritative bullets and the aiming preview.
// These are normalized proxies, not animated bone hitboxes: cosmetic outfits never change damage.
import { WORLD } from '../world/worldSpec';
import { hitBox, hitCylinder, pedTop } from './aimRay';
import { stanceDrop } from './combatStance';

/** Wire values appended to FX.Shot. None is not a confirmed pedestrian impact. */
export const REGION = { none: 0, head: 1, body: 2, extremity: 3 } as const;
export type HitRegion = (typeof REGION)[keyof typeof REGION];
/** Initial tuning, applied before the existing armor and friendly-fire rules. */
export const REGION_DAMAGE = { [REGION.none]: 1, [REGION.head]: 2, [REGION.body]: 1, [REGION.extremity]: 0.65 } as const;

export interface HitPose {
  x: number; y: number; foot: number; angle: number;
  crouched?: boolean; down?: boolean;
  /** Non-humanoid actors keep their old neutral damage volume. */
  neutral?: boolean;
}
export interface RegionHit { t: number; region: HitRegion }

/** First impact on a finite 3D segment, with deterministic body-first ties at seams.
 *  Lying bodies remain neutral until their prone/ragdoll poses have authoritative geometry. */
export function hitPedRegions(x0: number, y0: number, z0: number, dx: number, dy: number, dz: number, p: HitPose): RegionHit | null {
  if (![x0, y0, z0, dx, dy, dz, p.x, p.y, p.foot, p.angle].every(Number.isFinite)) return null;
  if (p.down || p.neutral) {
    const t = hitCylinder(x0, y0, z0, dx, dy, dz, p.x, p.y, p.down ? 0.3 : 0.45, p.foot, p.foot + pedTop(!!p.down));
    return t === null ? null : { t, region: REGION.body };
  }
  const s = WORLD.pedScale ?? 1.55, drop = stanceDrop(p.crouched);
  let best: RegionHit | null = null;
  const take = (t: number | null, region: HitRegion) => {
    if (t !== null && (best === null || t < best.t - 1e-9)) best = { t, region };
  };
  const box = (fwd: number, side: number, hl: number, hw: number, bottom: number, top: number, region: HitRegion) => {
    const c = Math.cos(p.angle), sn = Math.sin(p.angle);
    take(hitBox(x0, y0, z0, dx, dy, dz, {
      x: p.x + (c * fwd - sn * side) * s, y: p.y + (sn * fwd + c * side) * s,
      angle: p.angle, hl: hl * s, hw: hw * s,
    }, p.foot + bottom, p.foot + top), region);
  };
  // Torso, then the smaller head. Height bands do not award a headshot to a shoulder graze.
  const hips = Math.max(0.18, 0.76 * s - drop), neck = 1.60 * s - drop;
  box(0, 0, 0.25, 0.28, hips, neck, REGION.body);
  take(hitCylinder(x0, y0, z0, dx, dy, dz, p.x, p.y, 0.22 * s, p.foot + neck, p.foot + 1.95 * s - drop), REGION.head);
  // Two leg volumes and two arm volumes, rotated with the target (not the shooter's camera).
  for (const side of [-1, 1]) {
    box(0, side * 0.13, 0.23, 0.13, 0, hips, REGION.extremity);
    box(0, side * 0.37, 0.24, 0.09, Math.max(hips, 0.90 * s - drop), 1.50 * s - drop, REGION.extremity);
  }
  return best;
}
