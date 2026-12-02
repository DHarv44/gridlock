// A mechanic's garage, run as the dealership's showroom (hud/showroom.ts): your car turns on the
// stand, a card for each part of it (and the whole job at once) with what it costs to fix, its
// condition as bars. Prices are the server's (shared/sim/repairs.ts), read live as you pay.
import { VEHICLES } from '../../shared/packs';
import type { YouState } from '../../shared/protocol';
import { PART_NAMES, type PartName, unpackParts } from '../../shared/sim/parts';
import { type Condition, partCondition, repairPrice } from '../../shared/sim/repairs';
import { GarageScene } from '../render/garageScene';
import { PART_ICONS } from './partIcons';
import { $, type Offer, type ShopSpec, type ShowItem, statBars } from './showroom';

export interface MechanicVisit {
  shop: string;
  type: number;            // the vehicle on the stand
  color: number;
  you: () => YouState | null;
  /** Pays for a part's repair, or 'all'. */
  buy: (part: PartName | 'all') => void;
  close: () => void;
}

interface PartItem extends ShowItem { part: PartName | 'all' }

const LABEL: Record<PartName, string> = { engine: 'Engine', radiator: 'Radiator', brakes: 'Brakes', steering: 'Steering', tyres: 'Tyres' };

export function mechanicShop(v: MechanicVisit): ShopSpec<PartItem> {
  const spec = VEHICLES[v.type];
  const items: PartItem[] = [
    { key: 'all', part: 'all', name: 'Fix everything', group: 'The whole job', thumb: PART_ICONS.all },
    ...PART_NAMES.map((n) => ({ key: n, part: n, name: LABEL[n], group: 'Parts', thumb: PART_ICONS[n] })),
  ];
  /** The car as it is now: null once it's gone off the stand (you got out, it blew up). */
  const condition = (): { you: YouState; c: Condition } | null => {
    const you = v.you();
    return you && you.vt === v.type ? { you, c: { health: you.vhp, parts: unpackParts(you.vparts) } } : null;
  };
  const price = (c: Condition, p: PartName | 'all') =>
    p === 'all' ? PART_NAMES.reduce((t, n) => t + repairPrice(spec, c, n), 0) : repairPrice(spec, c, p);
  const offer = (it: PartItem): Offer => {
    const now = condition();
    const cost = now ? price(now.c, it.part) : 0;
    return cost
      ? { label: it.part === 'all' ? 'Fix it all' : 'Fix', price: cost, can: now!.you.cash + now!.you.bank >= cost, note: '', owned: false }
      : { label: now ? 'Nothing to fix' : 'Drive in first', price: 0, can: false, note: '', owned: true, ownedLabel: now ? 'Good' : '' };
  };
  return {
    title: v.shop,
    sub: spec.name,
    items,
    stage: (canvas) => {
      const g = new GarageScene(canvas);
      g.setCar(v.type, v.color);
      return { show: () => {}, render: (dt) => g.render(dt), spinBy: (r) => g.spinBy(r), dispose: () => g.dispose() };
    },
    offer,
    details: (it) => {
      const now = condition();
      if (!now) return '';
      const parts = it.part === 'all' ? PART_NAMES : [it.part];
      return statBars(parts.map((n) => {
        const pct = Math.round(partCondition(now.c, n) * 100);
        return [LABEL[n], pct, 100, `${pct}%${note(now.you, now.c, n)}`];
      }));
    },
    money: () => { const y = v.you(); return !y ? '' : y.bank > 0 ? `Cash ${$(y.cash)} · Bank ${$(y.bank)}` : `Cash ${$(y.cash)}`; },
    buy: (it) => v.buy(it.part),
    close: v.close,
  };
}

/** What's showing: flats, steam. */
function note(you: YouState, c: Condition, n: PartName): string {
  if (n === 'tyres') {
    const flat = c.parts.tyres.filter((t) => t <= 0).length;
    return flat ? ` · ${flat} flat` : '';
  }
  if (n === 'radiator' && (you.vheat ?? 0) > 0.5) return ' · hot';
  return '';
}
