// The gun shop's counter (hud/showroom.ts runs it): body armor, rigs and backpacks, and every weapon
// in stock, each on a card with its picture; the picked one turns on the lit turntable. Owned guns
// (anywhere in your inventory) sell ammo instead.
import { lengthText } from '../game/units';
import { ARMOR_MODEL, ITEMS, RULES, WEAPONS, type WeaponPart, weaponIndex } from '../../shared/packs';
import type { BuyKind, GearView, YouState } from '../../shared/protocol';
import { WeaponStage, weaponThumbs } from '../render/weaponStage';
import { gearItems } from './inventory/view';
import { itemNote } from './itemRows';
import { fitsNames, modChanges } from './partText';
import { type Offer, type ShopSpec, type ShowItem, statBars } from './showroom';

export interface GunShopVisit {
  shop: string;
  stock: string[];                 // weapon ids on sale
  you: () => YouState | null;      // read live: cash, weapons, armor change as you buy
  gear: () => GearView | null;     // read live: the guns you have, wherever they are
  buy: (kind: BuyKind, id: string) => void;
  close: () => void;
}

/** `wi`: the weapon (-1 armor, -2 an item, `item` its id). */
interface GunItem extends ShowItem { parts: WeaponPart[]; wi: number; item?: string }

const GROUPS = ['Melee', 'Pistols', 'SMGs', 'Shotguns', 'Rifles', 'Sniper', 'Heavy', 'Heavy', 'Throwables', 'Launchers'];

export function gunShop(v: GunShopVisit): ShopSpec<GunItem> {
  const items: Omit<GunItem, 'thumb'>[] = [{ key: 'armor', name: 'Body Armor', group: 'Protection', parts: ARMOR_MODEL, wi: -1 }];
  for (const it of ITEMS) {
    if (!it.price || !it.model || !it.sold?.includes('verb:gunshop')) continue;
    const group = it.part ? 'Weapon parts' : it.container?.wear === 'rig' ? 'Rigs' : 'Backpacks';
    items.push({ key: `item:${it.id}`, name: it.name, group, parts: it.model, wi: -2, item: it.id });
  }
  for (const id of v.stock) {
    const wi = weaponIndex(id), w = WEAPONS[wi];
    if (w.model) items.push({ key: w.id, name: w.name, group: GROUPS[w.slot] ?? 'Other', parts: w.model, wi });
  }
  const thumbs = weaponThumbs(items.map((i) => ({ key: i.key, parts: i.parts })));
  const parts = new Map(items.map((i) => [i.key, i.parts]));
  const none: Offer = { label: '', price: 0, can: false, note: '', owned: false };
  const offer = (it: GunItem): Offer => {
    const you = v.you();
    if (!you) return none;
    const money = you.cash + you.bank; // cash first, then the bank
    if (it.item) {
      const spec = ITEMS.find((x) => x.id === it.item)!;
      return { label: 'Buy', price: spec.price!, can: money >= spec.price!, note: itemNote(spec), owned: false };
    }
    if (it.wi < 0) {
      const full = you.ar >= 100;
      return { label: full ? 'Armor full' : 'Buy armor', price: RULES.armorPrice, can: !full && money >= RULES.armorPrice, note: `Armor ${Math.round(you.ar)} / 100`, owned: false };
    }
    const w = WEAPONS[it.wi];
    // One you picked up isn't yours to keep (it's left on you when you die) till you buy it.
    const held = gearItems(v.gear()).find((t) => t.gun && t.id === w.id), owned = !!held?.bought;
    if (owned && w.clip === 0) return { label: 'Owned', price: 0, can: false, note: 'You have one', owned: true };
    if (owned) return { label: `Ammo +${w.ammoBundle}`, price: w.ammoPrice, can: money >= w.ammoPrice, note: 'Owned', owned: true };
    return { label: 'Buy', price: w.price, can: money >= w.price, note: held ? 'Picked up: buy it to keep it' : '', owned: false };
  };
  return {
    title: v.shop,
    sub: 'Guns, ammo, body armor and gear.',
    items: items.map((i) => ({ ...i, thumb: thumbs.get(i.key) ?? '' })),
    start: 1,
    stage: (canvas) => {
      const st = new WeaponStage(canvas);
      return { show: (k) => st.show(k, parts.get(k)!), render: (dt) => st.render(dt), spinBy: (r) => st.spinBy(r), dispose: () => st.dispose() };
    },
    offer,
    details: (it) => (it.item ? partDetails(it.item) : it.wi < 0 ? '' : stats(it.wi, (v.you()?.w ?? []).map((h) => h[0]))),
    wallet: v.you,
    buy: (it) => {
      if (it.item) { v.buy('item', it.item); return; }
      const o = offer(it);
      v.buy(it.wi < 0 ? 'armor' : o.label === 'Buy' ? 'weapon' : 'ammo', it.wi < 0 ? '' : it.key);
    },
    close: v.close,
  };
}

/** A weapon part's changes, better ones and worse ones marked, and the guns it fits. */
function partDetails(id: string): string {
  const it = ITEMS.find((x) => x.id === id);
  if (!it?.part) return '';
  const rows = modChanges(it.part.mods).map((c) => `<div class="part-mod ${c.good ? 'good' : 'bad'}"><span>${c.name}</span><b>${c.text}</b></div>`).join('');
  return `${rows || '<div class="part-mod"><span>Looks only</span></div>'}<div class="part-fits">Fits: ${fitsNames(id).join(', ')}</div>`;
}

/** Damage, fire rate, range and magazine against the strongest sold weapon, each marked with the
 *  gun of the same kind you carry (the best of them), when you have one and it's another. */
function stats(wi: number, carried: number[]): string {
  const w = WEAPONS[wi];
  const sold = WEAPONS.filter((x) => x.price > 0);
  const dmg = (x: typeof w) => x.projectile ? x.projectile.blast * 1.2 : x.damage * (x.pellets ?? 1);
  const mine = carried.map((i) => WEAPONS[i]).filter((x) => x && x.price > 0 && x.id !== w.id && x.slot === w.slot).sort((a, b) => b.price - a.price)[0];
  const rows: [string, number, number, string, number?][] = [
    ['Damage', dmg(w), Math.max(...sold.map(dmg)), w.projectile ? 'explosive' : `${w.damage}${w.pellets ? ` ×${w.pellets}` : ''}`, mine && dmg(mine)],
    ['Fire rate', w.rate, Math.max(...sold.map((x) => x.rate)), `${w.rate}/s`, mine?.rate],
    ['Range', w.range, Math.max(...sold.map((x) => x.range)), lengthText(w.range), mine?.range],
  ];
  if (w.clip) rows.push(['Magazine', Math.min(w.clip, 100), 100, `${w.clip}`, mine?.clip ? Math.min(mine.clip, 100) : undefined]);
  return statBars(rows, mine ? `Your ${mine.name}` : '');
}
