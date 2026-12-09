import { rewindTargets } from './hitHistory';
import { untouchable } from '../../../shared/kids';
import { planarPitch, type ShotTarget } from '../../../shared/sim/combatTrace';
import { REGION } from '../../../shared/sim/hitRegions';
import type { Ped } from '../entities';
import type { World } from '../world';
import { poseOf } from './lean';

/** A bounded spatial query; cabin occupants are resolved by vehicle exposure, not standing proxies. */
export function shotTargets(w: World, me: Ped | undefined, x: number, y: number, dx: number, dy: number, skipVehicle: number, rewind = false): ShotTarget[] {
  const targets: ShotTarget[] = [], mx = x + dx / 2, my = y + dy / 2, r = Math.hypot(dx, dy) / 2;
  w.pedHash.query(mx, my, r + 2, p => {
    if (p === me || p.dead || p.vehicle || untouchable(p.spec)) return;
    const b = p.body, pose = poseOf(p);
    targets.push({ kind: 'ped', id: p.id, pose: { x: b.x, y: b.y, angle: b.angle,
      foot: w.statics.groundAt(b.x, b.y) + b.alt, down: p.down > 0, neutral: !!p.spec.rover,
      crouched: pose.crouch, side: pose.side, hug: pose.hug } });
  });
  w.vehHash.query(mx, my, r + 8, v => {
    if (v.id === skipVehicle) return;
    const b = v.body, floor = w.statics.groundAt(b.x, b.y) + b.alt;
    targets.push({ kind: 'vehicle', id: v.id, box: { x: b.x, y: b.y, angle: b.angle, hl: v.spec.length / 2, hw: v.spec.width / 2 }, bottom: floor, top: floor + v.spec.height });
  });
  return rewind ? rewindTargets(w, me, targets) : targets;
}
export function automaticPitch(w: World, p: Ped, m: { x: number; y: number; z: number; angle: number }, range: number, rewind = false, fallback = 0): number {
  if (p.manualAim && (p.vehicle || (p.aimRegion ?? REGION.body) === REGION.body)) return fallback;
  const targets = shotTargets(w, p, m.x, m.y, Math.cos(m.angle) * range, Math.sin(m.angle) * range, p.vehicle, rewind);
  return planarPitch(m.x, m.y, m.z + w.statics.groundAt(p.body.x, p.body.y), m.angle, range, targets,
    p.player && !p.vehicle ? p.aimRegion ?? REGION.body : REGION.body, fallback);
}
