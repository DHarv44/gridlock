// Finite 3-D first-impact rules used by every hitscan camera and the client preview.
import { hitBox, pedTop, AIM_PITCH } from './aimRay';
import { hitPedRegions, REGION, type HitRegion, type HitPose } from './hitRegions';
import { WORLD } from '../world/worldSpec';
import { stanceDrop } from './combatStance';
import type { Obb } from './dynamic';

export interface ShotLine { x: number; y: number; z: number; dx: number; dy: number; dz: number }
export type ShotTarget = { kind: 'ped'; id: number; pose: HitPose }
  | { kind: 'vehicle'; id: number; box: Obb; bottom: number; top: number };
export interface ShotImpact { t: number; kind: 'none' | 'wall' | 'ped' | 'vehicle'; id: number; region: HitRegion }

export function traceShot(r: ShotLine, wall: number | null, targets: Iterable<ShotTarget>): ShotImpact {
  let best: ShotImpact = { t: wall ?? 1, kind: wall === null ? 'none' : 'wall', id: 0, region: REGION.none };
  if (!Object.values(r).every(Number.isFinite)) return { t: 0, kind: 'none', id: 0, region: REGION.none };
  for (const on of targets) {
    const h = on.kind === 'ped' ? hitPedRegions(r.x, r.y, r.z, r.dx, r.dy, r.dz, on.pose) : null;
    const t = on.kind === 'ped' ? h?.t ?? null : hitBox(r.x, r.y, r.z, r.dx, r.dy, r.dz, on.box, on.bottom, on.top);
    if (t === null) continue;
    // Solids win exact seams; otherwise lower entity ID makes equal contacts order independent.
    const tie = Math.abs(t - best.t) <= 1e-9 && best.kind !== 'wall';
    const priority = best.kind === 'none' || (on.kind === 'vehicle' && best.kind === 'ped')
      || (on.kind === best.kind && on.id < best.id);
    if (t < best.t - 1e-9 || tie && priority) {
      best = { t, kind: on.kind, id: on.id, region: h?.region ?? REGION.none };
    }
  }
  return best;
}

/** Aiming chooses a point; the later trace, spread and intervening geometry still decide the hit. */
export function targetPoint(t: ShotTarget, region: HitRegion = REGION.body): { x: number; y: number; z: number; radius: number } {
  if (t.kind === 'vehicle') return { x: t.box.x, y: t.box.y, z: (t.bottom + t.top) / 2, radius: Math.min(t.box.hl, t.box.hw) };
  const p = t.pose, s = WORLD.pedScale ?? 1.55;
  if (p.down || p.neutral) return { x: p.x, y: p.y, z: p.foot + pedTop(!!p.down) * 0.5, radius: p.down ? 0.3 : 0.45 };
  const drop = stanceDrop(p.crouched) + (p.hug ?? 0) * 0.22, low = Math.max(0.18, 0.76 * s - drop);
  const legs = region === REGION.extremity, side = (p.side ?? 0) * (legs ? 0.7 : 1);
  return { x: p.x - Math.sin(p.angle) * side, y: p.y + Math.cos(p.angle) * side,
    z: p.foot + (region === REGION.head ? 1.775 * s - drop : legs ? low * 0.5 : (low + 1.60 * s - drop) * 0.5),
    radius: (region === REGION.head ? 0.19 : legs ? 0.23 : 0.28) * s };
}

/** Vertical assistance only. No yaw snap, random critical hit, hit guarantee or cover bypass.
 *  Choose before recoil/spread so a pellet cannot bend back toward a target after scattering. */
export function planarPitch(x: number, y: number, z: number, yaw: number, range: number, targets: Iterable<ShotTarget>, region: HitRegion = REGION.body, fallback = 0): number {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  let best = Infinity, id = Infinity, pitch = fallback;
  for (const t of targets) {
    const point = targetPoint(t, region), dx = point.x - x, dy = point.y - y;
    const along = dx * c + dy * s, across = Math.abs(-dx * s + dy * c);
    if (along <= 0.25 || Math.hypot(along, point.z - z) > range || across > point.radius) continue;
    if (along > best || along === best && t.id >= id) continue;
    const a = Math.atan2(z - point.z, along);
    if (Math.abs(a) > AIM_PITCH) continue;
    best = along; id = t.id; pitch = a;
  }
  return pitch;
}
