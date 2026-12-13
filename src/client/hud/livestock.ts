import { buyers, freight, offer, stageOf, stockHour, type StockStop } from '../../shared/livestock';
import { SERVICES } from '../../shared/packs';
import type { City } from '../../shared/world/cityTypes';
import { ownedOf } from '../game/ownedState';
import type { MenuContent, MenuRow } from './menuModal';
import type { Buy } from './places';

const money = (n: number) => '$' + n.toLocaleString('en-US');
export function livestockMenu(city: City, stop: StockStop, day: number, minutes: number, buy: Buy): MenuContent {
  const rows: MenuRow[] = [], now = stockHour(day, minutes);
  const wait = (until: number) => Math.ceil((until - now) * 60) + ' game min';
  for (const place of stop.buyer ? city.services : [city.services[stop.id]]) {
    const book = ownedOf(place.id);
    if (!book?.mine) continue;
    for (const s of SERVICES[place.spec].livestock ?? []) {
      const b = book.herd?.batches[s.kind], ship = b?.shipment;
      const group = s.count + ' ' + s.kind;
      const action = (op: string) => () => buy('livestock', [op, s.kind, book.herd?.revision ?? 0].join(':') + (op === 'auction' ? ':' + day : ''), place.id);
      if (ship) {
        if (stop.buyer && stop.buyer !== ship.buyer) continue;
        const ready = now >= ship.arrives;
        rows.push({ group: stop.buyer ? place.name : group, price: money(ship.value),
          name: stop.buyer ? (ready ? 'Sell ' : 'Awaiting ') + group : buyers[ship.buyer],
          sub: ready ? 'Delivered · Collect at the main entrance' : 'Arrives in ' + wait(ship.arrives),
          disabled: !stop.buyer || !ready, onClick: action('sell') });
      } else if (stop.buyer) continue;
      else if (!b) {
        rows.push({ name: 'Buy ' + s.count + ' ' + s.young, price: money(s.price), group,
          sub: s.stages + ' rounds of care · ' + s.hours + 'h each · Feed ' + money(s.feed) + ' per round', onClick: action('buy') });
      } else if (stageOf(b, now) >= s.stages) {
        for (const buyer of ['auction', 'plant'] as const) rows.push({ name: 'Ship to ' + buyers[buyer], group,
          sub: (buyer === 'auction' ? 'Daily bid' : 'Fixed price') + ' · Collect ' + money(offer(s, buyer, day)) + ' in person after 1h',
          price: money(freight), onClick: action(buyer) });
      } else if (b.due !== undefined && now < b.due) {
        rows.push({ name: 'Growing · ' + wait(b.due) + ' left', group, sub: 'Fed and clean', disabled: true });
      } else {
        const fresh = b.due !== undefined, round = group + ' · Round ' + (stageOf(b, now) + 1) + '/' + s.stages;
        if (fresh || !b.fed) rows.push({ name: 'Feed ' + s.kind, group: round, price: money(s.feed), onClick: action('feed') });
        if (fresh || !b.clean) rows.push({ name: 'Muck out ' + s.kind + ' pen', group: round, onClick: action('clean') });
      }
    }
  }
  if (!rows.length) rows.push({ name: stop.buyer ? 'No deliveries here' : 'Ranch owners only',
    sub: stop.buyer ? 'Ship mature animals from your ranch’s round pen.' : 'Buy this ranch at the barn’s tack counter.', disabled: true });
  return { title: stop.name, subtitle: stop.buyer ? 'Livestock deliveries' : 'Feed and muck out each round. Shipping costs ' + money(freight) + ' per batch.', rows };
}
