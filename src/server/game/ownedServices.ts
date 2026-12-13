// Services a player can buy (ServiceSpec.owned): a ranch. Bought at its counter (economy 'own'),
// it's theirs for good. Each game hour its owner's in town and anyone's on shift there it earns its
// `income` into its till, and a `cut` of whatever it sells goes in too (sale()). Its staff are the
// residents on its trades' posts (ServiceSpec.staff, serviceRoster.ts): each hour they work they
// earn their wage (RULES.wages by their trade's means), settled at midnight out of the till first,
// then the owner's bank and pocket; what can't be paid is owed in the till. The owner empties the
// till at the counter (economy 'till').
import { PROFESSIONS, RULES, SERVICES } from '../../shared/packs';
import { type Batch, buyers, freight, type Herd, offer, stageOf, stockHour, stockStops } from '../../shared/livestock';
import { payCashFirst } from './systems/economy';
import { Mode, type OwnedView } from '../../shared/protocol';
import type { Player } from './entities';
import { textTo } from './missions/cell';
import type { ServicePost } from './serviceRoster';
import type { World } from './world';

/** One owned service as it's saved: its place (City.services id), owner (room profile key), till. */
export interface SavedOwned { herd?: Herd; place: number; owner: string; till: number; wages?: number; takings?: number }

interface Book { herd?: Herd; place: number; owner: string | null; till: number; wages: number; takings: number }

const $ = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

export class OwnedServices {
  private books = new Map<number, Book>();
  private hour = -1;
  private stops: ReturnType<typeof stockStops>;
  /** Something changed: `pl` whose money moved (resend their save), and everyone's view of it. */
  onChange: (pl?: Player) => void = () => {};

  constructor(private w: World, saved: SavedOwned[] | undefined, private ownerName: (key: string) => string) {
    this.stops = stockStops(w.city);
    for (const p of w.city.services) {
      if (!SERVICES[p.spec]?.owned) continue;
      const s = saved?.find((b) => b.place === p.id);
      this.books.set(p.id, { place: p.id, owner: s?.owner ?? null, till: s?.till ?? 0, wages: s?.wages ?? 0, takings: s?.takings ?? 0, herd: structuredClone(s?.herd) });
    }
  }

  /** A character started over (server/startOver.ts): their businesses are for sale again, the
   *  tills emptied. */
  release(key: string): void {
    let any = false;
    for (const b of this.books.values()) if (b.owner === key) { Object.assign(b, { owner: null, herd: undefined, till: 0, wages: 0, takings: 0 }); any = true; }
    if (any) this.onChange();
  }

  save(): SavedOwned[] {
    return [...this.books.values()].filter((b) => b.owner).map((b) => ({ place: b.place, owner: b.owner!, till: b.till, wages: b.wages, takings: b.takings, herd: structuredClone(b.herd) }));
  }

  private name(b: Book): string { return this.w.city.services[b.place]?.name ?? 'the business'; }
  private spec(b: Book) { return SERVICES[this.w.city.services[b.place].spec].owned!; }
  private ownerOf(b: Book): Player | undefined {
    if (!b.owner) return undefined;
    for (const pl of this.w.players.values()) if (pl.ownerKey === b.owner) return pl;
    return undefined;
  }

  /** Its trades' posts (ServiceSpec.staff). */
  private posts(b: Book): ServicePost[] {
    const lot = this.w.city.services[b.place].lot, out: ServicePost[] = [];
    for (const post of this.w.services?.posts.values() ?? []) if (post.lot === lot && post.profession) out.push(post);
    return out;
  }

  /** Who's on shift now, and what an hour of them costs. */
  private onShift(b: Book): { people: number; wages: number } {
    let people = 0, wages = 0;
    for (const post of this.posts(b)) {
      const r = this.w.services!.current(post);
      if (!r || r.deceased) continue;
      people++;
      wages += RULES.wages[Math.max(0, Math.min(RULES.wages.length - 1, PROFESSIONS.find((p) => p.id === post.profession)?.means ?? 1))] ?? 0;
    }
    return { people, wages };
  }

  /** Something sold at a place (a horse at the ranch): its owner's cut goes in the till. */
  sale(place: number, amount: number): void {
    const b = this.books.get(place);
    if (!b?.owner || amount <= 0) return;
    const cut = Math.round(amount * this.spec(b).cut);
    b.till += cut;
    b.takings += cut;
    this.onChange();
  }

  /** Buying it ('own') or emptying its till ('till'), at its counter (economy.ts checks the reach). */
  act(pl: Player, kind: 'own' | 'till', place: number): string | null {
    const b = this.books.get(place);
    if (!b) return 'Not for sale.';
    if (kind === 'own') {
      if (b.owner) return b.owner === pl.ownerKey ? 'It\'s already yours.' : 'It isn\'t for sale.';
      const price = this.spec(b).price;
      if (pl.cash + pl.bank < price) return `${this.name(b)} is ${$(price)}. You haven't got it.`;
      const fromCash = Math.min(pl.cash, price);
      pl.cash -= fromCash; pl.bank -= price - fromCash;
      Object.assign(b, { owner: pl.ownerKey, till: 0, wages: 0, takings: 0 });
      this.w.notify('info', `${pl.name} bought ${this.name(b)}`);
      textTo(pl, this.name(b), `${this.name(b)} is yours, with ${this.posts(b).length} staff on the books. Wages come from the till first at midnight. Manage livestock at the first round pen across from the barn.`);
    } else {
      if (b.owner !== pl.ownerKey) return 'That\'s not your till.';
      if (b.till <= 0) return b.till < 0 ? `The till owes ${$(-b.till)} in wages.` : 'The till is empty.';
      this.w.earn(pl, b.till);
      this.w.notify('money', `+${$(b.till)} from ${this.name(b)}`, pl);
      b.till = 0;
    }
    this.onChange(pl);
    return null;
  }

  livestock(pl: Player, command: string, place: number): string | null {
    const w = this.w, book = this.books.get(place), p = w.peds.get(pl.pid);
    if (!book?.owner || book.owner !== pl.ownerKey) return 'You need to own this ranch.';
    if (!p || p.dead || p.down > 0 || pl.down || pl.mode !== Mode.Foot) return 'Stand on foot to handle livestock.';
    const [act, kind, rev, quotedDay, extra] = command.split(':');
    if (quotedDay !== (act === 'auction' ? String(w.gameDay) : undefined)) return 'Check today’s auction bid.';
    const spec = SERVICES[w.city.services[place].spec].livestock?.find(s => s.kind === kind);
    const herd: Herd = book.herd ?? { revision: 0, batches: {} };
    if (!spec || extra !== undefined || rev !== String(herd.revision)) return 'Check the current stock list.';
    const b = herd.batches[spec.kind], now = stockHour(w.gameDay, w.gameMinutes);
    const stop = this.stops.find(c => act === 'sell' ? !!c.buyer && c.buyer === b?.shipment?.buyer : !c.buyer && c.id === place);
    if (!stop || Math.hypot(p.body.x - stop.x, p.body.y - stop.y) > 3.5) return 'Go to the correct livestock counter.';
    const stage = b ? stageOf(b, now) : 0;
    if (act === 'buy' && !b) {
      if (!payCashFirst(pl, spec.price)) return 'Not enough money.';
      herd.batches[spec.kind] = { stage: 0 };
    } else if (act === 'sell' && b?.shipment && now >= b.shipment.arrives) {
      delete herd.batches[spec.kind];
      w.earn(pl, b.shipment.value);
      w.notify('money', '+' + $(b.shipment.value) + ' for ' + kind, pl);
    } else if (b && !b.shipment && stage === spec.stages && (act === 'plant' || act === 'auction')) {
      if (!this.stops.some(c => c.buyer === act)) return 'No buyer available.';
      if (!payCashFirst(pl, freight)) return 'Not enough for the hauler.';
      const value = offer(spec, act, w.gameDay);
      herd.batches[spec.kind] = { stage, shipment: { buyer: act, arrives: now + 1, value } };
      textTo(pl, this.name(book), 'Your ' + kind + ' arrive in one game hour. Collect ' + $(value) + ' outside the main entrance at ' + buyers[act] + ' (map → Work).');
    } else if (b && !b.shipment && stage < spec.stages && (b.due === undefined || now >= b.due)) {
      const next: Batch = stage === b.stage ? { ...b } : { stage };
      if (act === 'feed' && !next.fed) {
        if (!payCashFirst(pl, spec.feed)) return 'Not enough for feed.';
        next.fed = true;
      } else if (act === 'clean' && !next.clean) next.clean = true;
      else return 'Check the chores for this pen.';
      if (next.fed && next.clean) next.due = now + spec.hours;
      herd.batches[spec.kind] = next;
    } else return 'This batch is not ready.';
    herd.revision++;
    book.herd = herd;
    this.onChange(pl);
    return null;
  }

  /** Once a game hour: income and wages while the owner's in town; at midnight, payroll. */
  update(): void {
    const hour = Math.floor(this.w.gameMinutes / 60) % 24;
    if (hour === this.hour) return;
    const first = this.hour < 0;
    this.hour = hour;
    if (first) return;
    if (!this.books.size) return;
    for (const b of this.books.values()) {
      const pl = this.ownerOf(b);
      if (!pl) continue;
      const { people, wages } = this.onShift(b);
      if (people) { b.till += this.spec(b).income; b.takings += this.spec(b).income; b.wages += wages; }
      if (hour === 0) this.payroll(b, pl);
    }
    // Everyone's view too: who's on shift changes by the hour.
    this.onChange();
  }

  private payroll(b: Book, pl: Player): void {
    const owed = b.wages, takings = b.takings;
    b.wages = 0; b.takings = 0;
    if (!owed && !takings) return;
    // From the till, then the bank, then the pocket; the rest is owed (the till goes below zero).
    let due = owed;
    const fromTill = Math.min(Math.max(0, b.till), due); b.till -= fromTill; due -= fromTill;
    const fromBank = Math.min(Math.max(0, pl.bank), due); pl.bank -= fromBank; due -= fromBank;
    const fromCash = Math.min(Math.max(0, pl.cash), due); pl.cash -= fromCash; due -= fromCash;
    b.till -= due;
    textTo(pl, 'Payroll', `${this.name(b)}: takings ${$(takings)}, wages ${$(owed)}.` + (due > 0 ? ` ${$(due)} you couldn't pay is owed in the till.` : ` Till ${$(b.till)}.`));
  }

  private view(b: Book, pl: Player): OwnedView {
    const mine = !!b.owner && b.owner === pl.ownerKey;
    const staff = this.posts(b).length, on = this.onShift(b).people;
    const now = stockHour(this.w.gameDay, this.w.gameMinutes);
    const pens = SERVICES[this.w.city.services[b.place].spec].livestock?.map(s => {
      const batch = b.herd?.batches[s.kind];
      return batch && !batch.shipment ? stageOf(batch, now) : -1;
    });
    return { pens, place: b.place, owner: b.owner ? this.ownerName(b.owner) : null, staff, on, ...(mine ? { mine, till: b.till, herd: b.herd } : {}) };
  }

  /** Each as the property app lists it (game/sellow.ts): its place, price, owner (profile key), what
   *  it earns an hour staffed, and its staff. */
  listings(): { place: number; price: number; income: number; owner: string | null; staff: number }[] {
    return [...this.books.values()].map((b) => ({ place: b.place, price: this.spec(b).price, income: this.spec(b).income, owner: b.owner, staff: this.posts(b).length }));
  }

  /** A player's business changes hands (sold to another player in the property app,
   *  game/sellowDeals.ts): its till and what it owes go with it. */
  transfer(place: number, to: string): void {
    const b = this.books.get(place);
    if (!b) return;
    b.owner = to;
    this.onChange();
  }

  sendTo(pl: Player): void { pl.send({ t: 'owned', list: [...this.books.values()].map((b) => this.view(b, pl)) }); }
  sendAll(): void { for (const pl of this.w.players.values()) this.sendTo(pl); }
}
