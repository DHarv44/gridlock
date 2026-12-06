// The tuning garage at the body shop (shared/garage.ts says what fits what): a part fitted to the car
// you drove in, paid for unless the car has it already. A player's own car keeps what's done to it,
// paint included: it's saved with the character, by model, and put back on their cars in any room
// they join (applyMods, from carDelivery.ts ensureOwned).
import { SERVICES } from '../../../shared/packs';
import { fitted, has, partById, plain, takes, withPart } from '../../../shared/garage';
import type { CarMods, CarPart } from '../../../shared/packs/garageTypes';
import type { Place } from '../../../shared/world/cityTypes';
import type { Ped, Player, Vehicle } from '../entities';
import type { World } from '../world';

/** Fits part `id` to the car `p` is driving in the body shop `place`. Null: done (or already on). */
export function fitPart(w: World, pl: Player, p: Ped, place: Place, id: string, pay: (price: number) => boolean): string | null {
  const v = p.vehicle ? w.vehicles.get(p.vehicle) : undefined;
  if (SERVICES[place.spec].verb !== 'respray' || !v || p.seat !== 0) return 'Drive in first.';
  const part = partById(id);
  if (!part || !takes(v.spec, part)) return 'That does not fit this vehicle.';
  if (fitted(v.spec, v.mods, part.slot) === part) return part.nitro ? refill(w, pl, v, part.nitro, pay) : null;
  const free = has(v.mods, part);
  if (!free && !pay(part.price)) return 'Not enough money.';
  v.mods = withPart(v.mods, part);
  keepMods(w, pl, v);
  w.notify('money', free ? `${part.name} fitted` : `${part.name} fitted · -$${part.price.toLocaleString('en-US')}`, pl);
  return null;
}

/** The nitrous kit's already on: its bottle filled up, if it isn't full. */
function refill(w: World, pl: Player, v: Vehicle, nitro: NonNullable<CarPart['nitro']>, pay: (price: number) => boolean): string | null {
  if ((v.mods?.nitro ?? 0) >= nitro.seconds - 0.01) return 'The bottle\'s full.';
  if (!pay(nitro.refill)) return 'Not enough money.';
  v.mods = { fit: {}, own: [], ...v.mods, nitro: nitro.seconds };
  keepMods(w, pl, v);
  w.notify('money', `Nitrous refilled · -$${nitro.refill.toLocaleString('en-US')}`, pl);
  return null;
}

/** A new coat of paint: a player's own car keeps it. */
export function keepPaint(w: World, pl: Player, v: Vehicle): void {
  if (!mine(w, pl, v)) return;
  v.mods = { fit: {}, own: [], ...v.mods, color: v.color };
  keepMods(w, pl, v);
}

/** Whether `v` is one of the player's own cars. */
const mine = (w: World, pl: Player, v: Vehicle): boolean => w.registry.get(v)?.owner === 'player:' + pl.ownerKey;

/** The car's mods onto the character (by model) and every car of that model they have here. */
function keepMods(w: World, pl: Player, v: Vehicle): void {
  if (!mine(w, pl, v)) return;
  const mods = plain(v.mods) ? undefined : v.mods;
  pl.mods ??= {};
  if (mods) pl.mods[v.spec.id] = mods; else delete pl.mods[v.spec.id];
  applyMods(w, pl, v.spec.id);
}

/** The character's mods onto their cars in this room (all of them, or one model's): registrations
 *  and any out in the street. */
export function applyMods(w: World, pl: Player, model?: string): void {
  for (const r of w.registry.owned('player:' + pl.ownerKey) ?? []) {
    if (model && r.model !== model) continue;
    const mods: CarMods | undefined = pl.mods?.[r.model];
    const live = w.registry.liveVehicle(r.vin);
    if (mods) r.mods = mods; else delete r.mods;
    if (live) live.mods = mods;
    if (mods?.color !== undefined) { r.color = mods.color; if (live) live.color = mods.color; }
  }
}
