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
  crouched?: boolean | number; down?: boolean;
  /** Shared lateral upper-body offset and cover lowering; legs step partway under the lean. */
  side?: number; hug?: number;
  /** Non-humanoid actors keep their old neutral damage volume. */
  neutral?: boolean;
}
export interface RegionHit { t: number; region: HitRegion }

export type PedVolume = { x: number; y: number; bottom: number; top: number; region: HitRegion } &
  ({ shape: 'cylinder'; r: number } | { shape: 'box'; angle: number; hl: number; hw: number });

/** One source for damage geometry and the development overlay. No cosmetic scale enters it. */
export function pedVolumes(p: HitPose, visit: (v: PedVolume) => void): void {
  if (p.down || p.neutral) {
    visit({ shape: 'cylinder', x: p.x, y: p.y, r: p.down ? 0.3 : 0.45,
      bottom: p.foot, top: p.foot + pedTop(!!p.down), region: REGION.body });
    return;
  }
  const s = WORLD.pedScale ?? 1.55, drop = stanceDrop(p.crouched) + (p.hug ?? 0) * 0.22;
  const lean = p.side ?? 0, c = Math.cos(p.angle), sn = Math.sin(p.angle);
  const box = (side: number, hl: number, hw: number, bottom: number, top: number, region: HitRegion, offset = lean) =>
    visit({ shape: 'box', x: p.x - sn * (side * s + offset), y: p.y + c * (side * s + offset),
      angle: p.angle, hl: hl * s, hw: hw * s, bottom: p.foot + bottom, top: p.foot + top, region });
  const hips = Math.max(0.18, 0.76 * s - drop), neck = 1.60 * s - drop;
  // Torso-first seam priority. Legs follow the midpoint between the hips and stepped feet.
  box(0, 0.25, 0.28, hips, neck, REGION.body);
  visit({ shape: 'cylinder', x: p.x - sn * lean, y: p.y + c * lean, r: 0.22 * s,
    bottom: p.foot + neck, top: p.foot + 1.95 * s - drop, region: REGION.head });
  for (const side of [-1, 1]) {
    box(side * 0.13, 0.23, 0.13, 0, hips, REGION.extremity, lean * 0.7);
    box(side * 0.37, 0.24, 0.09, Math.max(hips, 0.90 * s - drop), 1.50 * s - drop, REGION.extremity);
  }
}

/** First impact on a finite 3D segment, with deterministic body-first ties at seams.
 *  Lying bodies remain neutral until their prone/ragdoll poses have authoritative geometry. */
export function hitPedRegions(x0: number, y0: number, z0: number, dx: number, dy: number, dz: number, p: HitPose): RegionHit | null {
  if (![x0, y0, z0, dx, dy, dz, p.x, p.y, p.foot, p.angle, p.side ?? 0, p.hug ?? 0, Number(p.crouched ?? 0)].every(Number.isFinite)) return null;
  let best: RegionHit | null = null;
  pedVolumes(p, v => {
    const t = v.shape === 'cylinder' ? hitCylinder(x0, y0, z0, dx, dy, dz, v.x, v.y, v.r, v.bottom, v.top)
      : hitBox(x0, y0, z0, dx, dy, dz, v, v.bottom, v.top);
    if (t !== null && (best === null || t < best.t - 1e-9)) best = { t, region: v.region };
  });
  return best;
}
