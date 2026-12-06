// A depot's own vans parked in its yard (ServiceSpec.rounds.parked; a public works yard's trucks,
// roadCrew.parked: the season's, plows or sweepers): in its van lot's bays if it has one, else a row
// nose-in to the front wall, either side of the door, the door and the loading pad in front of it
// kept clear. Kept like a station's cars (systems/population.ts fixed spawns): put back while nobody's
// near to see, and one driven off is replaced a while later.
import { SERVICES, VEHICLES, vehicleIndex } from '../../../shared/packs';
import { Dir } from '../../../shared/world/cityTypes';
import { type FleetLayout, fleetLayout } from '../../../shared/world/fleetLot';
import { PARK_IN } from '../../../shared/world/worksYard';
import type { World } from '../world';
import { crewVehicle, seasonWork } from './roadCrew';

/** Clear either side of the door (m), the gap between vans (m), off the wall (m). */
const DOOR_CLEAR = 10, GAP = 1.3, OFF_WALL = 0.8;

export function yardVans(w: World): { x: number; y: number; angle: number; type: number; leash: number }[] {
  const out: { x: number; y: number; angle: number; type: number; leash: number }[] = [];
  for (const place of w.city.services) {
    const lot = w.city.lots[place.lot], crew = SERVICES[place.spec].roadCrew;
    const rounds = SERVICES[place.spec].rounds ?? (crew && { vehicle: crewVehicle(crew, seasonWork(w)), parked: crew.parked });
    if (!rounds?.parked) continue;
    const type = vehicleIndex(rounds.vehicle), spec = VEHICLES[type];
    // A works yard (world/worksGrounds.ts): out on the apron before every other bay door, nose out.
    const yard = w.city.grounds?.find((g) => g.place === place.id)?.depot;
    if (yard) {
      for (let n = 0; n < rounds.parked && 2 * n < yard.bays.length; n++) {
        const bay = yard.bays[2 * n], out1 = PARK_IN + spec.length / 2 + 0.6;
        out.push({ x: bay.x + Math.cos(bay.angle) * out1, y: bay.y + Math.sin(bay.angle) * out1, angle: bay.angle, type, leash: 15 });
      }
      continue;
    }
    const b = lot?.building?.rect;
    if (!b || lot.front < 0) continue;
    // A depot with a van lot (world/fleetLot.ts) keeps them there, backed into its bays: every
    // other bay from the gates in, row after row (a spawn wants nothing within 5 m of it).
    const vans = fleetOf(w, place.lot);
    if (vans) {
      for (let n = 0; n < rounds.parked; n++) {
        const row = vans.rows[n % vans.rows.length], k = Math.floor(n / vans.rows.length);
        const bay = row.bays[2 * k + (n % vans.rows.length) % 2];
        if (bay) out.push({ x: bay.x, y: bay.y, angle: bay.angle, type, leash: 15 });
      }
      continue;
    }
    // The wall the yard's in front of, and which way is out from it.
    const along = lot.front === Dir.N || lot.front === Dir.S;
    const out1 = lot.front === Dir.S || lot.front === Dir.E ? 1 : -1;
    const wall = lot.front === Dir.N ? b.y0 : lot.front === Dir.S ? b.y1 : lot.front === Dir.W ? b.x0 : b.x1;
    const off = wall + out1 * (OFF_WALL + spec.length / 2);
    // Facing the wall: nose in.
    const angle = along ? (out1 > 0 ? -Math.PI / 2 : Math.PI / 2) : (out1 > 0 ? Math.PI : 0);
    const door = along ? place.x : place.y, lo = along ? b.x0 : b.y0, hi = along ? b.x1 : b.y1;
    const step = spec.width + GAP;
    for (let n = 0; n < rounds.parked; n++) {
      // Alternating sides of the door, working outward.
      const side = n % 2 ? -1 : 1, k = Math.floor(n / 2);
      const s = door + side * (DOOR_CLEAR + spec.width / 2 + k * step);
      if (s - spec.width / 2 < lo + 1 || s + spec.width / 2 > hi - 1) continue;
      out.push({ x: along ? s : off, y: along ? off : s, angle, type, leash: 15 });
    }
  }
  return out;
}

/** The van lot (world/fleetLot.ts) on the same block as a place's lot, if it has one. */
export function fleetOf(w: World, lotId: number): FleetLayout | null {
  const lot = w.city.lots[lotId];
  if (!lot) return null;
  for (const id of w.city.blocks[lot.block].lots) { const f = fleetLayout(w.city.lots[id]); if (f) return f; }
  return null;
}
