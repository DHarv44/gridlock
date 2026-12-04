// What you can do with a listing in the property app (hud/phoneSellow.ts): buy it or sell yours to
// the market, list yours for other players at your price, make an offer on theirs, answer the
// offers on yours (server game/sellowDeals.ts), save it, or put it on the map. A price is set on its
// row with left / right, a step at a time.
import type { SellowListing } from '../../shared/protocol';
import type { SellowSend } from './phoneSellow';

export type Act =
  | { a: 'deal' | 'ask' | 'withdraw' | 'offer' | 'unoffer' | 'save' | 'go' }
  | { a: 'accept' | 'decline'; id: number; who: string; amount: number };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const $ = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

/** The rows under a listing's details, in order. */
export function actionsOf(l: SellowListing): Act[] {
  const out: Act[] = [];
  if (l.sell !== undefined || (l.close === 'app' && !l.mine)) out.push({ a: 'deal' });
  if (l.mine) {
    out.push({ a: 'ask' });
    if (l.ask !== undefined) {
      out.push({ a: 'withdraw' });
      for (const o of l.offers ?? []) out.push({ a: 'accept', id: o.id, who: o.from, amount: o.amount }, { a: 'decline', id: o.id, who: o.from, amount: o.amount });
    }
  } else if (l.close === 'offer') {
    out.push({ a: 'offer' });
    if (l.myOffer !== undefined) out.push({ a: 'unoffer' });
  }
  out.push({ a: 'save' }, { a: 'go' });
  return out;
}

/** Rows whose price steps with left / right. */
export const priced = (act: Act | undefined): boolean => act?.a === 'ask' || act?.a === 'offer';

/** Where a price starts when the listing's opened: yours at your price (or its estimate), theirs at
 *  your offer (or their price). */
export const startAmount = (l: SellowListing): number => (l.mine ? l.ask ?? l.estimate : l.myOffer ?? l.ask ?? l.estimate);

/** A price step: about 2% of what it's worth, in $500s. */
export const stepOf = (l: SellowListing): number => Math.max(500, Math.round((l.estimate * 0.02) / 500) * 500);

export function labelOf(act: Act, l: SellowListing, amount: number, saved: boolean): string {
  switch (act.a) {
    case 'deal': return l.mine ? `Sell now<em>${$(l.sell ?? l.price)}</em>` : `Buy<em>${$(l.price)}</em>`;
    case 'ask': return `<span>‹ ${l.ask !== undefined ? 'Reprice' : 'List'} at ${$(amount)} ›</span>`;
    case 'withdraw': return 'Take it off the market';
    case 'offer': return `<span>‹ Offer ${$(amount)} ›</span>`;
    case 'unoffer': return `Take back your offer<em>${$(l.myOffer ?? 0)}</em>`;
    case 'accept': return `Accept ${esc(act.who)}<em>${$(act.amount)}</em>`;
    case 'decline': return `Decline ${esc(act.who)}`;
    case 'save': return saved ? 'Saved ★' : 'Save';
    case 'go': return 'Show on map';
  }
}

/** Sends what a row does to the server (save and map are the app's own). */
export function sendAct(send: SellowSend, act: Act, l: SellowListing, amount: number): void {
  const key = l.key;
  switch (act.a) {
    case 'deal': send({ t: 'sellow', op: l.mine ? 'sell' : 'buy', key }); break;
    case 'ask': case 'offer': send({ t: 'sellow', op: act.a, key, amount }); break;
    case 'withdraw': case 'unoffer': send({ t: 'sellow', op: act.a, key }); break;
    case 'accept': case 'decline': send({ t: 'sellow', op: act.a, key, id: act.id }); break;
  }
}
