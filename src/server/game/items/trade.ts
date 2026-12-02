// Handing items between players standing together: given outright, or offered for a price the other
// accepts (or not) within OFFER_SECONDS. Nothing changes hands unless both are still there.
import { ITEMS, RULES } from '../../../shared/packs';
import { type ItemOffer, Mode } from '../../../shared/protocol';
import type { Ped, Player } from '../entities';
import type { World } from '../world';
import { putStack, roomFor, type Stack, take } from './bag';

/** How close (m) you must be to hand something over. */
const REACH = 4;
const OFFER_SECONDS = 30;

interface Offer { from: number; i: number; n: number; vin?: string; price: number; until: number }

const standing = (w: World, pl: Player | undefined): Ped | undefined => {
  const p = pl && w.peds.get(pl.pid);
  return p && !p.dead && !p.vehicle && pl!.mode < Mode.Dead ? p : undefined;
};

/** Other players close enough to hand things to. */
export function nearPlayers(w: World, pl: Player): Player[] {
  const p = standing(w, pl);
  if (!p) return [];
  return [...w.players.values()].filter((o) => {
    const q = o !== pl && standing(w, o);
    return q && Math.hypot(q.body.x - p.body.x, q.body.y - p.body.y) < REACH;
  });
}

export class Trades {
  /** Recipient player id -> what they're being offered. */
  private offers = new Map<number, Offer>();

  constructor(private w: World, private changed: (pl: Player) => void) {}

  /** What `pl` is being offered, as their phone shows it. */
  offerTo(pl: Player): ItemOffer | null {
    const o = this.offers.get(pl.id), from = o && this.w.players.get(o.from);
    if (!o || !from) return null;
    return { from: from.id, name: from.name, item: { id: ITEMS[o.i].id, n: o.n }, price: o.price };
  }

  private partner(pl: Player, to: number): Player | string {
    const o = this.w.players.get(to);
    return o && nearPlayers(this.w, pl).includes(o) ? o : 'They need to be right here.';
  }

  give(pl: Player, slot: number, n: number, to: number): string | null {
    const o = this.partner(pl, to);
    if (typeof o === 'string') return o;
    const s = pl.bag[slot];
    if (!s) return 'Nothing there.';
    const k = Math.min(n, s.n, roomFor(o.bag, s.i, RULES.bagCapacity));
    if (k < 1) return `${o.name} can't carry that.`;
    const moved = take(pl.bag, slot, k)!;
    putStack(o.bag, moved, RULES.bagCapacity); // a present's as kept as it was
    this.w.notify('info', `${pl.name} gave you ${ITEMS[moved.i].name}${k > 1 ? ' ×' + k : ''}`, o);
    this.changed(pl); this.changed(o);
    return null;
  }

  offer(pl: Player, slot: number, n: number, to: number, price: number): string | null {
    const o = this.partner(pl, to);
    if (typeof o === 'string') return o;
    const s = pl.bag[slot];
    if (!s || !Number.isInteger(price) || price < 0 || price > 10_000_000) return 'Nothing there.';
    this.offers.set(o.id, { from: pl.id, i: s.i, n: Math.min(n, s.n), price, until: this.w.time + OFFER_SECONDS, ...(s.vin ? { vin: s.vin } : {}) });
    this.w.notify('info', `${pl.name} offers you ${ITEMS[s.i].name} for $${price.toLocaleString('en-US')}: see your bag`, o);
    this.changed(o);
    return null;
  }

  answer(pl: Player, accept: boolean): string | null {
    const o = this.offers.get(pl.id);
    this.offers.delete(pl.id);
    this.changed(pl);
    const seller = o && this.w.players.get(o.from);
    if (!o || !seller) return accept ? 'The offer\'s gone.' : null;
    if (!accept) { this.w.notify('info', `${pl.name} turned it down.`, seller); return null; }
    if (typeof this.partner(pl, seller.id) === 'string') return 'They need to be right here.';
    const slot = seller.bag.findIndex((s: Stack) => s.i === o.i && s.vin === o.vin && s.n >= o.n);
    if (slot < 0) return 'They don\'t have it any more.';
    if (roomFor(pl.bag, o.i, RULES.bagCapacity) < o.n) return 'No room in your bag.';
    if (pl.cash + pl.bank < o.price) return 'Not enough money.';
    const fromCash = Math.min(pl.cash, o.price);
    pl.cash -= fromCash;
    pl.bank -= o.price - fromCash;
    this.w.earn(seller, o.price);
    const moved = take(seller.bag, slot, o.n)!;
    putStack(pl.bag, moved, RULES.bagCapacity, o.price > 0 || !!moved.bought); // paid for: yours to keep
    this.w.notify('money', `${pl.name} bought ${ITEMS[o.i].name}: +$${o.price.toLocaleString('en-US')}`, seller);
    this.changed(seller);
    return null;
  }

  /** Offers lapse; nobody's offered anything by someone who's gone. */
  update(): void {
    for (const [to, o] of this.offers) {
      if (this.w.time < o.until && this.w.players.has(o.from) && this.w.players.has(to)) continue;
      this.offers.delete(to);
      const pl = this.w.players.get(to);
      if (pl) this.changed(pl);
    }
  }
}
