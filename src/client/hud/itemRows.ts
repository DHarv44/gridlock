// Items over a counter (packs ITEMS `sold`, RULES.fenceAt): what a place sells for your bag, and the
// goods a fence will take off you. The server checks everything again (game/items/shop.ts).
import { ITEMS, RULES } from '../../shared/packs';
import type { ItemSpec } from '../../shared/packs/types';
import type { BagView, BuyKind, YouState } from '../../shared/protocol';
import type { PaneRow } from './pane';

const $ = (n: number) => `$${n.toLocaleString('en-US')}`;

/** Whether a place with this workplace tag sells items or fences goods (so it has a counter to go to). */
export const dealsIn = (tag: string): boolean => RULES.fenceAt.includes(tag) || ITEMS.some((it) => it.sold?.includes(tag));

/** What an item does, in a few words. */
export function itemNote(it: ItemSpec): string {
  const u = it.use;
  const what = !u ? (it.value ? `Fences for ${$(it.value)}` : '') : 'heal' in u ? `+${u.heal} health` : 'repair' in u
    ? `Patches a vehicle up to ${Math.round(u.upTo * 100)}%` : u.open === 'pick' ? 'Picks car trunks' : 'Forces car trunks';
  return [what, `${it.weight} kg`].filter(Boolean).join(' · ');
}

/** The counter's stock: `kind` 'item' at a service, 'goods' at a property. */
export function shopRows(tag: string, you: YouState, bag: BagView | null, buy: (kind: BuyKind, id: string) => void, kind: 'item' | 'goods'): PaneRow[] {
  const free = bag ? bag.cap - bag.kg : Infinity;
  return ITEMS.filter((it) => it.price && it.sold?.includes(tag)).map((it) => ({
    name: it.name, sub: itemNote(it), price: $(it.price!), group: 'For your bag',
    affordable: you.cash + you.bank >= it.price!, disabled: it.weight > free + 1e-9, onClick: () => buy(kind, it.id),
  }));
}

/** Goods in your bag the fence here takes, a whole row at a time. */
export function fenceRows(tag: string, bag: BagView | null, buy: (kind: BuyKind, id: string) => void): PaneRow[] {
  if (!bag || !RULES.fenceAt.includes(tag)) return [];
  const rows: PaneRow[] = [];
  bag.items.forEach((r, slot) => {
    const it = ITEMS.find((x) => x.id === r.id);
    if (it?.value) rows.push({ name: `${it.name}${r.n > 1 ? ' ×' + r.n : ''}`, sub: 'Sell', price: $(it.value * r.n), group: 'Goods', onClick: () => buy('fence', String(slot)) });
  });
  if (!rows.length) rows.push({ name: 'Nothing in your bag they buy', group: 'Goods', disabled: true });
  return rows;
}
