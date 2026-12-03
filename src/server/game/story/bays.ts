// A free bay in a depot's van lot (world/fleetLot.ts), for a story's `bay:<place id>` spot: where a
// shift's van waits for you, and where you park it when you're done.
import type { VanBay } from '../../../shared/world/fleetLot';
import { fleetOf } from '../systems/depotYard';
import type { World } from '../world';

/** A vehicle's middle this close (m) to a bay's takes it (bays are 3.2 m apart: one in the next bay
 *  doesn't; one parked across two takes both). */
const TAKEN = 2.4;

/** Nothing in the bay but (if given) this vehicle. */
export function bayFree(w: World, bay: VanBay, except = 0): boolean {
  let free = true;
  w.vehiclesNear(bay.x, bay.y, TAKEN, (v) => { if (v.id !== except && Math.hypot(v.body.x - bay.x, v.body.y - bay.y) < TAKEN) free = false; });
  return free;
}

/** The free bay nearest `from` in the van lot of the place on lot `lotId`; null: no van lot there,
 *  or it's full. `except`: a vehicle that doesn't count as in the way (the one being parked). */
export function freeBay(w: World, lotId: number, from: { x: number; y: number }, except = 0): VanBay | null {
  const f = fleetOf(w, lotId);
  let best: VanBay | null = null, bd = Infinity;
  for (const bay of f?.all ?? []) {
    const d = Math.hypot(bay.x - from.x, bay.y - from.y);
    if (d < bd && bayFree(w, bay, except)) { bd = d; best = bay; }
  }
  return best;
}
