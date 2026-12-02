// Buying items over a counter (packs ITEMS `sold`: a service's verb or a property's id) and selling
// goods to a fence (RULES.fenceAt). Cash first, then the bank, like every shop.
import { counterClosed } from '../../../shared/shopHours';
import { ITEMS, itemIndex, PROPERTIES, RULES, SERVICES } from '../../../shared/packs';
import { Mode } from '../../../shared/protocol';
import type { Place } from '../../../shared/world/cityTypes';
import type { Player } from '../entities';
import type { World } from '../world';
import { put, roomFor, take } from './bag';

/** The counter `pl` is at, as a workplace tag, or an error. */
function counterTag(w: World, pl: Player, property: boolean, placeId: number): { tag: string; place: Place } | string {
  const p = w.peds.get(pl.pid);
  if (!p || p.dead || pl.mode >= Mode.Dead || p.vehicle) return 'Not now.';
  const place = property ? w.city.properties[placeId] : w.city.services[placeId];
  if (!place) return 'Nothing here.';
  const spot = place.counter ?? place;
  if (Math.min(Math.hypot(place.x - p.body.x, place.y - p.body.y), Math.hypot(spot.x - p.body.x, spot.y - p.body.y)) > 12) return 'Too far away.';
  const spec = property ? PROPERTIES[place.spec] : SERVICES[place.spec];
  const closed = counterClosed(spec.counterHours, w.gameMinutes);
  if (closed) return closed;
  return { tag: property ? `property:${PROPERTIES[place.spec].id}` : `verb:${SERVICES[place.spec].verb}`, place };
}

/** Buys one of item `id` at a service (`property` false) or a property's counter. Error or null. */
export function buyItem(w: World, pl: Player, id: string, property: boolean, placeId: number): string | null {
  const at = counterTag(w, pl, property, placeId);
  if (typeof at === 'string') return at;
  const i = itemIndex(id), spec = ITEMS[i];
  if (!spec?.price || !spec.sold?.includes(at.tag)) return 'Not sold here.';
  if (pl.cash + pl.bank < spec.price) return 'Not enough money.';
  if (!roomFor(pl.bag, i, RULES.bagCapacity)) return 'No room in your bag.';
  const fromCash = Math.min(pl.cash, spec.price);
  pl.cash -= fromCash;
  pl.bank -= spec.price - fromCash;
  put(pl.bag, i, 1, RULES.bagCapacity, undefined, true);
  w.notify('money', `${spec.name} · -$${spec.price}`, pl);
  return null;
}

/** Sells bag row `slot` (all of it) to the fence you're at. Error or null. */
export function fenceItem(w: World, pl: Player, slot: number, placeId: number): string | null {
  const at = counterTag(w, pl, false, placeId);
  if (typeof at === 'string') return at;
  if (!RULES.fenceAt.includes(at.tag)) return 'They don\'t buy goods here.';
  const s = pl.bag[slot], spec = s && ITEMS[s.i];
  if (!spec?.value) return 'Nobody wants that.';
  const sold = take(pl.bag, slot, s.n)!;
  const pay = spec.value * sold.n;
  w.earn(pl, pay);
  w.notify('money', `Sold ${spec.name}${sold.n > 1 ? ' ×' + sold.n : ''} · +$${pay}`, pl);
  return null;
}
