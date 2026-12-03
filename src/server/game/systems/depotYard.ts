// A depot's own vans parked in its yard (ServiceSpec.rounds.parked): a row nose-in to the front
// wall, either side of the door, the door and the loading pad in front of it kept clear. Kept like
// a station's cars (systems/population.ts fixed spawns): put back while nobody's near to see, and
// one driven off is replaced a while later.
import { SERVICES, VEHICLES, vehicleIndex } from '../../../shared/packs';
import { Dir } from '../../../shared/world/cityTypes';
import type { World } from '../world';

/** Clear either side of the door (m), the gap between vans (m), off the wall (m). */
const DOOR_CLEAR = 10, GAP = 1.3, OFF_WALL = 0.8;

export function yardVans(w: World): { x: number; y: number; angle: number; type: number; leash: number }[] {
  const out: { x: number; y: number; angle: number; type: number; leash: number }[] = [];
  for (const place of w.city.services) {
    const rounds = SERVICES[place.spec].rounds, lot = w.city.lots[place.lot];
    const b = lot?.building?.rect;
    if (!rounds?.parked || !b || lot.front < 0) continue;
    const type = vehicleIndex(rounds.vehicle), spec = VEHICLES[type];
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
