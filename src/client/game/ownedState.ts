// The services players can own (a ranch) as the server last said (server game/ownedServices.ts,
// protocol S2C 'owned'): who owns each, its staff, and the till if it's yours. Read by its menu
// (hud/places.ts ownedRows).
import type { OwnedView } from '../../shared/protocol';

const owned = new Map<number, OwnedView>();

/** The service at City.services `place`, if it's one a player can own. */
export const ownedOf = (place: number): OwnedView | null => owned.get(place) ?? null;
export function setOwned(list: OwnedView[]): void {
  owned.clear();
  for (const v of list) owned.set(v.place, v);
}
