// Snapshot adapter for the same finite shot query the server uses. Pose and position share time.
import { PEDS, VEHICLES } from '../../shared/packs';
import { untouchable } from '../../shared/kids';
import { EK, PF } from '../../shared/protocol';
import { rowPose, PED_ALT } from '../../shared/sim/combatPose';
import type { ShotTarget } from '../../shared/sim/combatTrace';
import type { StaticWorld } from '../../shared/world/collision';
import type { EntityStore } from '../net/entities';

export function viewShotTargets(store: EntityStore, statics: StaticWorld, me: number): ShotTarget[] {
  const out: ShotTarget[] = [];
  for (const e of store.all.values()) {
    const d = e.data;
    if (e.kind === EK.Ped) {
      if (e.id === me || d[6] & PF.dead || d[8] || untouchable(PEDS[d[2]])) continue;
      const p = e.pose ?? rowPose(d);
      const alt = d.length > PED_ALT ? e.alt : d[6] & PF.roof ? statics.floorAt(e.x, e.y) : 0;
      out.push({ kind: 'ped', id: e.id, pose: { x: e.x, y: e.y, angle: e.angle,
        foot: statics.groundAt(e.x, e.y) + alt, crouched: p.crouch, side: p.side, hug: p.hug,
        down: !!(d[6] & PF.down), neutral: !!PEDS[d[2]]?.rover } });
    } else if (e.kind === EK.Veh) {
      const s = VEHICLES[d[2]];
      if (!s) continue;
      const bottom = statics.groundAt(e.x, e.y) + e.alt;
      out.push({ kind: 'vehicle', id: e.id, bottom, top: bottom + s.height,
        box: { x: e.x, y: e.y, angle: e.angle, hl: s.length / 2, hw: s.width / 2 } });
    }
  }
  return out;
}
