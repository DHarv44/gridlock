// A depot's own vans parked in its yard (ServiceSpec.rounds.parked): in its van lot's bays if it has
// one, else a row nose-in to the front wall, either side of the door, the door and the loading pad in
// front of it kept clear. A public works yard's trucks (ServiceSpec.roadCrew) each have a bay of the
// barn, and stand on the apron before it while their crew's home, the season's kind (plows or
// sweepers); out on the streets, theirs stands empty. Kept like a station's cars (systems/
// population.ts fixed spawns): put back, or taken away, only while nobody's near to see, and one
// driven off is replaced a while later.
import { SERVICES, VEHICLES, vehicleIndex } from '../../../shared/packs';
import { Dir } from '../../../shared/world/cityTypes';
import { type FleetLayout, fleetLayout } from '../../../shared/world/fleetLot';
import { PARK_IN } from '../../../shared/world/worksYard';
import type { World } from '../world';
import { crewVehicle, seasonWork } from './roadCrew';

/** Clear either side of the door (m), the gap between vans (m), off the wall (m). */
const DOOR_CLEAR = 10, GAP = 1.3, OFF_WALL = 0.8;

/** A vehicle kept parked in a yard. `home`: only while this says so (a road crew's truck while its
 *  crew's in); `typeOf`: the kind it is when it's put there (the season's); `clear`: nothing else
 *  this near (m) when it's put there (default the population's). */
export interface YardVan { x: number; y: number; angle: number; type: number; leash: number; home?: () => boolean; typeOf?: () => number; clear?: number }

export function yardVans(w: World): YardVan[] {
  const out: YardVan[] = [];
  for (const place of w.city.services) {
    const lot = w.city.lots[place.lot], crew = SERVICES[place.spec].roadCrew;
    // A works yard (world/worksGrounds.ts): each truck on the apron before its own bay, nose out.
    const yard = crew && w.city.grounds?.find((g) => g.place === place.id)?.depot;
    if (crew && yard) {
      const typeOf = () => vehicleIndex(crewVehicle(crew, seasonWork(w)));
      const length = Math.max(VEHICLES[vehicleIndex(crew.plow)].length, crew.sweeper ? VEHICLES[vehicleIndex(crew.sweeper)].length : 0);
      for (let n = 0; n < crew.count && n < yard.bays.length; n++) {
        const bay = yard.bays[n], out1 = PARK_IN + length / 2 + 0.6;
        const home = () => !w.services?.units.filter((u) => u.kind === 'roads' && u.lot === place.lot)[n]?.squad;
        out.push({ x: bay.x + Math.cos(bay.angle) * out1, y: bay.y + Math.sin(bay.angle) * out1, angle: bay.angle, type: typeOf(), leash: 15, home, typeOf, clear: 2 });
      }
      continue;
    }
    const rounds = SERVICES[place.spec].rounds;
    if (!rounds?.parked) continue;
    const type = vehicleIndex(rounds.vehicle), spec = VEHICLES[type];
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
