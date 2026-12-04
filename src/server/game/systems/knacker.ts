// Selling an animal at a rendering works' gate (verb `knacker`, ServiceSpec.knacker): ride it up and
// they take it off you for what's in it, by its condition, more for one that isn't yours (no
// questions asked). Your own goes for good, off your books; someone else's they can claim again
// from their garage. The works won't buy back the horses out of its own pasture.
import { SERVICES, vehicleIndex } from '../../../shared/packs';
import type { Place } from '../../../shared/world/cityTypes';
import type { Ped, Player } from '../entities';
import { removeVehicle, unseatPed } from '../factory';
import type { World } from '../world';
import { firstPen } from './graze';

/** What they'd give for it now: its price × value × condition, × stolen if it isn't yours. */
export function knackerValue(w: World, pl: Player, place: Place, price: number, hp: number, maxHp: number, mine: boolean): number {
  const k = SERVICES[place.spec].knacker!;
  return Math.round(price * k.value * Math.max(0.3, hp / maxHp) * (mine ? 1 : k.stolen));
}

/** Sells the animal `p` is riding at `place`'s gate (economy.ts checks the reach). Error or null. */
export function sellAnimal(w: World, pl: Player, p: Ped, place: Place): string | null {
  const k = SERVICES[place.spec].knacker;
  if (!k) return 'They don\'t buy animals here.';
  const v = p.vehicle && p.seat === 0 ? w.vehicles.get(p.vehicle) : undefined;
  if (!v || !v.spec.grazes || v.spec.material !== 'flesh' || v.wrecked) return 'Ride one up to the gate.';
  const g = (w.city.grounds ?? []).find((x) => x.place === place.id);
  const pen = firstPen(v);
  if (pen && g?.pens.includes(pen)) return 'That one\'s already ours.';
  const mine = v.owner === pl.id;
  const value = knackerValue(w, pl, place, v.spec.price, v.hp, v.spec.hp, mine);
  unseatPed(w, p, true);
  if (mine) {
    // Off your books for good: one of its kind out of your garage, and it no longer answers you.
    const i = pl.garage.indexOf(vehicleIndex(v.spec.id));
    if (i >= 0) pl.garage.splice(i, 1);
    if (pl.mount === v.id) delete pl.mount;
    if (pl.garageCar === v.id) pl.garageCar = 0;
  }
  removeVehicle(w, v);
  w.earn(pl, value);
  const line = k.lines.length ? k.lines[Math.floor(w.rng.next() * k.lines.length)] : '';
  w.notify('money', `+$${value.toLocaleString('en-US')} for the ${v.spec.name.toLowerCase()}${mine ? '' : ' (no questions asked)'}${line ? '. ' + line : ''}`, pl);
  return null;
}
