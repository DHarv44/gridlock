// Mechanics: drive in and choose what to fix (the client's menu, hud/places.ts): the engine (the
// vehicle's health), the radiator, brakes, steering and tyres (shared/sim/parts.ts), each priced by
// how far gone it is and what the vehicle's worth (shared/sim/repairs.ts), or the lot at once. The
// bodywork's the body shop's (respray). The fix cheat does it all for nothing.
import { SERVICES } from '../../../shared/packs';
import { PART_NAMES, type PartName } from '../../../shared/sim/parts';
import { partWorn, repairPrice } from '../../../shared/sim/repairs';
import type { Place } from '../../../shared/world/cityTypes';
import type { Ped, Player, Vehicle } from '../entities';
import type { World } from '../world';

/** Puts `part` (or the lot) back as new. */
export function fixPart(v: Vehicle, part: PartName | 'all'): void {
  if (part === 'all') { for (const n of PART_NAMES) fixPart(v, n); return; }
  const p = v.parts;
  switch (part) {
    case 'engine': v.hp = v.spec.hp; if (!v.wrecked) v.burning = -1; v.tyreFire = 0; break;
    case 'radiator': p.radiator = 1; v.heat = 0; v.heatTold = false; break;
    case 'brakes': p.brakes = 1; break;
    case 'steering': p.steering = 1; break;
    case 'tyres': p.tyres = [1, 1, 1, 1]; v.tyreFire = 0; v.burnT = 0; break;
  }
}

/** A repair bought at a mechanic's (economy.ts buy 'repair'): `id` a part's name or 'all'. Returns
 *  an error, or null once it's paid for and done. */
export function repairAt(w: World, pl: Player, p: Ped, place: Place, id: string, pay: (price: number) => boolean): string | null {
  const v = p.vehicle ? w.vehicles.get(p.vehicle) : undefined;
  if (SERVICES[place.spec].verb !== 'mechanic' || !v || p.seat !== 0) return 'Drive in first.';
  if (v.wrecked) return 'Nothing left to fix.';
  const which = id === 'all' ? PART_NAMES.filter((n) => partWorn(state(v), n)) : (PART_NAMES as readonly string[]).includes(id) ? [id as PartName] : null;
  if (!which) return 'No such part.';
  if (!which.length || !partWorn(state(v), which[0])) return 'Nothing wrong with that.';
  const price = which.reduce((sum, n) => sum + repairPrice(v.spec, state(v), n), 0);
  if (!pay(price)) return 'Not enough money.';
  for (const n of which) fixPart(v, n);
  w.notify('money', `${id === 'all' ? 'All fixed' : `${label(which[0])} fixed`} · -$${price}`, pl);
  return null;
}

const state = (v: Vehicle) => ({ health: v.hp / v.spec.hp, parts: v.parts });
const label = (n: PartName) => n[0].toUpperCase() + n.slice(1);
