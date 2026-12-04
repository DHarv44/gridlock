// The phone's property app (RULES.listings: Sellow in Bayhaven; docs/PLAN.md section O, slice 1).
// One feed of every property in town, whatever owns it underneath:
// - the housing market's homes (housing.ts), listed or a player's;
// - the workplaces' firms (firmBook.ts): yours, and the nearest for sale;
// - the properties bought at their doors (systems/economy.ts `owners`): houses and flats with a
//   garage, the bars, clubs and shops;
// - the grounds: a ranch (ownedServices.ts), a zoo (zoo/zooBook.ts).
// Homes and firms are bought, and yours sold, in the app; the rest close in person at the property,
// and the app takes you there. Who owns what stays with each source (and is saved there).
import { PROPERTIES, RULES, SERVICES } from '../../shared/packs';
import type { SellowKind, SellowListing } from '../../shared/protocol';
import type { Player } from './entities';
import type { FirmBook } from './firmBook';
import type { HousingMarket } from './housing';
import { placeName } from './missions/helpers';
import type { OwnedServices } from './ownedServices';
import type { World } from './world';
import type { ZooBook } from './zoo/zooBook';

/** Where the listings come from (the room's books). */
export interface Market {
  housing?: HousingMarket;
  firms: FirmBook;
  /** Properties bought at their doors: City.properties id -> owner's profile key. */
  owners: Map<number, string>;
  owned: OwnedServices;
  zoos: ZooBook;
  ownerName: (key: string) => string;
}

const homeKind = (w: World, lot: number): SellowKind => (w.city.lots[lot].building?.kind === 'house' ? 'house' : 'flat');
const roomsIn = (area: number) => Math.max(1, Math.round(area / RULES.listings.roomArea));
const homeName = (kind: SellowKind, area: number) => `${roomsIn(area)}-room ${kind === 'house' ? 'house' : 'flat'}`;

/** A property's floor (m²): a house's footprint; a flat in a block, one floor of it, as big as a
 *  flat gets (housing.ts homeArea). */
function floorOf(w: World, lot: number): number | undefined {
  const b = w.city.lots[lot].building;
  if (!b) return undefined;
  const foot = Math.round((b.rect.x1 - b.rect.x0) * (b.rect.y1 - b.rect.y0));
  return b.kind === 'house' ? foot : Math.min(220, foot);
}

/** Everything the app lists, as `pl` sees it (which are theirs). */
export function sellowList(w: World, m: Market, pl: Player): SellowListing[] {
  const out: SellowListing[] = [], seen = new Set<number>();
  const owner = (key: string | null | undefined) => (key ? { owner: m.ownerName(key), ...(key === pl.ownerKey ? { mine: true } : {}) } : {});
  const at = (x: number, y: number) => placeName(w, x, y);
  // The housing market: homes for sale, and players' (yours to sell back).
  for (const h of m.housing?.homes() ?? []) {
    const kind = homeKind(w, h.lot), mine = h.key === pl.ownerKey;
    out.push({ key: 'home:' + h.id, kind, name: homeName(kind, h.area), what: h.zone, district: at(h.x, h.y), x: h.x, y: h.y,
      price: h.price, area: h.area, rooms: roomsIn(h.area), ...owner(h.key), close: h.key ? '' : 'app',
      ...(mine ? { sell: Math.round(h.price * RULES.homeSellBack) } : {}) });
  }
  // Firms: yours (what selling pays), then the nearest for sale.
  for (const f of m.firms.list(pl, RULES.listings.nearby)) {
    out.push({ key: 'firm:' + f.id, kind: 'business', name: f.name, what: f.trade, district: at(f.x, f.y), x: f.x, y: f.y,
      price: f.price, takings: f.net, staff: f.staff, owner: f.mine ? m.ownerName(pl.ownerKey) : f.owner, ...(f.mine ? { mine: true, sell: f.price } : {}),
      close: f.mine ? '' : f.buy ? 'app' : '' });
  }
  // Properties bought at the door.
  for (const p of w.city.properties) {
    const spec = PROPERTIES[p.spec], home = spec.kind === 'home', kind = home ? homeKind(w, p.lot) : 'business';
    const area = home ? floorOf(w, p.lot) : undefined, key = m.owners.get(p.id);
    out.push({ key: 'prop:' + p.id, kind, name: p.name || spec.name, what: spec.name, district: at(p.x, p.y), x: p.x, y: p.y, price: spec.price,
      ...(area ? { area, rooms: roomsIn(area) } : {}), ...(home && spec.garage ? { garage: spec.garage } : {}),
      ...(!home && spec.income ? { takings: spec.income * 24 } : {}), ...owner(key), close: key ? '' : 'visit' });
  }
  // The grounds: zoos, and the services bought at their counters (a ranch).
  for (const z of m.zoos.listings()) {
    const p = w.city.services[z.place];
    if (!p || seen.has(p.id)) continue;
    seen.add(p.id);
    out.push({ key: 'zoo:' + z.k, kind: 'grounds', name: p.name, what: SERVICES[p.spec].name, district: at(p.x, p.y), x: p.x, y: p.y, price: z.price,
      ...(z.takings ? { takings: z.takings } : {}), ...owner(z.owner), close: z.owner ? '' : 'visit' });
  }
  for (const o of m.owned.listings()) {
    const p = w.city.services[o.place];
    if (!p || seen.has(p.id)) continue;
    seen.add(p.id);
    out.push({ key: 'owned:' + o.place, kind: 'grounds', name: p.name, what: SERVICES[p.spec].name, district: at(p.x, p.y), x: p.x, y: p.y, price: o.price,
      takings: o.income * 24, staff: o.staff, ...owner(o.owner), close: o.owner ? '' : 'visit' });
  }
  return out;
}

/** Buys a listing sold in the app, or sells one of yours. Error or null. */
export function sellowAct(m: Market, pl: Player, op: 'buy' | 'sell', key: string): string | null {
  const [from, raw] = key.split(':'), id = Number(raw);
  if (!Number.isInteger(id)) return 'No such listing.';
  if (from === 'home') return !m.housing ? 'No homes here.' : op === 'sell' ? m.housing.sell(pl, id) : m.housing.buy(pl, id);
  if (from === 'firm') return op === 'sell' ? m.firms.sell(pl, id) : m.firms.buy(pl, id);
  return 'That one closes in person, at the property.';
}
