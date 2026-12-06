// A feed & tack store's menu (verb `saddlery`) and a ranch's tack room: what's on the horse you've
// brought (take it off), your spare tack (put it on), the store's tack in each color (bought onto
// the horse you've brought, or into your tack room) and its goods (server systems/tackStore.ts).
import { HORSE_GOODS, SERVICES, TACK } from '../../shared/packs';
import type { YouState } from '../../shared/protocol';
import { SHOD, tackName, tackShown } from '../../shared/tack';
import type { Place } from '../../shared/world/cityTypes';
import { hasGroomKit, tackRoom } from '../game/tackState';
import type { MenuContent, MenuRow } from './menuModal';
import type { Buy } from './places';

const $ = (n: number) => `$${n.toLocaleString('en-US')}`;
const SLOT_NAMES: Record<string, string> = { saddle: 'Saddle', head: 'Head', pad: 'Pad', shoes: 'Shoes' };

/** What's on your horse and what's in your tack room, to swap (a store or a ranch). */
export function tackRoomRows(place: Place, you: YouState, buy: Buy): MenuRow[] {
  const rows: MenuRow[] = [];
  const brought = (you.hk ?? -1) >= 0;
  if (brought) {
    const on = tackShown(you.hk!), shod = !!(you.hk! & SHOD);
    for (const t of on) rows.push({ name: tackName({ id: t.spec.id, colour: t.colour }), sub: SLOT_NAMES[t.slot], price: 'Take off', group: 'On your horse', onClick: () => buy('unfit', t.slot, place.id) });
    if (shod) rows.push({ name: 'Horseshoes', sub: SLOT_NAMES.shoes, price: 'Take off', group: 'On your horse', onClick: () => buy('unfit', 'shoes', place.id) });
    if (!on.length && !shod) rows.push({ name: 'Nothing on it', sub: 'Bare: ridden by the mane, no faster than a canter', group: 'On your horse', disabled: true });
  } else rows.push({ name: 'Bring your horse', sub: 'Ride it or lead it here, or whistle for it', group: 'On your horse', disabled: true });
  tackRoom().forEach((f, k) => rows.push({ name: tackName(f), sub: brought ? 'Put it on your horse' : 'In your tack room', price: brought ? 'Fit' : undefined,
    disabled: !brought, group: 'Your tack room', onClick: () => buy('fit', String(k), place.id) }));
  return rows;
}

/** The store: your horse and tack room, then everything it sells. */
export function saddleryContent(place: Place, you: YouState, buy: Buy, cash: number): MenuContent {
  const shop = SERVICES[place.spec].saddlery;
  const rows = tackRoomRows(place, you, buy);
  const brought = (you.hk ?? -1) >= 0;
  for (const spec of TACK) {
    if (!shop?.tack.includes(spec.id)) continue;
    const group = `${spec.name} · ${$(spec.price)}`;
    const colours = spec.colours?.length ? spec.colours : [{ name: spec.name, hex: '' }];
    colours.forEach((c, k) => rows.push({ name: spec.colours?.length ? c.name : spec.name, sub: k === 0 ? spec.blurb : undefined, price: $(spec.price),
      affordable: cash >= spec.price, group, onClick: () => buy('tack', `${spec.id}:${k}`, place.id) }));
  }
  for (const good of HORSE_GOODS) {
    if (!shop?.goods.includes(good.id)) continue;
    const owned = good.effect === 'groom' && hasGroomKit();
    const needsHorse = good.effect !== 'groom' && !brought;
    rows.push({ name: good.name, sub: owned ? 'You have one' : needsHorse ? `${good.blurb ?? ''} Bring your horse.` : good.blurb, price: $(good.price),
      affordable: cash >= good.price, disabled: owned || needsHorse, group: 'Feed & care', onClick: () => buy('goods', good.id, place.id) });
  }
  return { title: place.name, subtitle: brought ? 'What you buy goes straight on your horse; what it had on goes in your tack room.' : 'Bring your horse to have it fitted; anything else goes in your tack room.', rows };
}
