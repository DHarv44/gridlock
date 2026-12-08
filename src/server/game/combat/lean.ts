// A player aiming at eye level up against a wall or a car leans out past its edge, and shoots from
// there (shared/sim/coverLean.ts; the client's camera leans the same way: game/coverView.ts).
import { stanceDrop } from '../../../shared/sim/combatStance';
import { coverLean, type Lean, NO_LEAN } from '../../../shared/sim/coverLean';
import type { Ped } from '../entities';
import type { World } from '../world';
import { rayVehicle } from './fire';

/** The way's blocked at chest height by a wall or a vehicle on the ground. */
function blockedBy(w: World, z: number) {
  return (x0: number, y0: number, x1: number, y1: number): boolean => {
    if (w.statics.raycast(x0, y0, x1, y1, z)) return true;
    let hit = false;
    w.vehHash.query((x0 + x1) / 2, (y0 + y1) / 2, Math.hypot(x1 - x0, y1 - y0) / 2 + 8, (v) => {
      if (!hit && v.body.alt < 1 && rayVehicle(x0, y0, x1 - x0, y1 - y0, v) !== null) hit = true;
    });
    return hit;
  };
}

/** How `p` leans this moment (players aiming on foot only). */
export function leanOf(w: World, p: Ped): Lean {
  if (!p.player || !p.steady || p.vehicle) return NO_LEAN;
  return coverLean(p.body.x, p.body.y, p.aim, blockedBy(w, p.body.alt + 1.2 - stanceDrop(p.crouched)));
}
