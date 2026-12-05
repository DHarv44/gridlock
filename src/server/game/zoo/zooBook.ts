// The zoos' books (docs/ZOO.md): a zoo in the city's grounds (world/grounds.ts) whose service has a
// `zoo` spec can be bought at its office. Its owner sets the ticket and collects the till there.
// By the hour, while the gates are open, visitors come in (shared/zoo/attendance.ts) and, while the
// owner's in town (as a business's income, systems/business.ts), pay at the gate and at the stands
// (zooStands.ts). At midnight the day's feed and the wages come out of the till, the sick are seen to
// (zooNight.ts) and the day's books close.
import { SERVICES, VEHICLES } from '../../../shared/packs';
import type { ZooSpec } from '../../../shared/packs/zooTypes';
import type { S2C } from '../../../shared/protocol';
import { feedBill, hourShare, isOpen, perDay, STAY_HOURS } from '../../../shared/zoo/attendance';
import type { ZooDay, ZooView } from '../../../shared/zoo/view';
import { care, startStaff, type ZooStaff } from '../../../shared/zoo/staff';
import { standSales, standStay, standWages, type ZooStands } from '../../../shared/zoo/stands';
import { wellbeing, type ZooPen } from '../../../shared/zoo/wellbeing';
import type { Grounds } from '../../../shared/world/grounds';
import type { Player } from '../entities';
import type { World } from '../world';
import { take } from '../systems/barSeats';
import { type SavedPen, savePens, startPens, stock, works } from './zooPens';
import { ZooCrew } from './zooCrew';
import { tryEscapes } from './zooEscape';
import { overnight } from './zooNight';
import { solidStands, standWorks, startStands } from './zooStands';
import { ZooStock } from './zooStock';
import { ZooTills } from './zooTill';
import { ZooVisitors } from './zooVisitors';

/** How near the office you must be to work it (m). */
const REACH = 4;

/** One zoo's book as it's saved. */
export interface SavedZoo { k: number; owner: string | null; ticket: number; till: number; today: ZooDay; yesterday: ZooDay | null; pens?: SavedPen[]; staff?: ZooStaff; stands?: ZooStands }

interface Book extends Omit<SavedZoo, 'pens' | 'staff' | 'stands'> { g: Grounds; spec: ZooSpec; pens: ZooPen[]; staff: ZooStaff; stands: ZooStands; arrivals: number[]; carry: number }

const blankDay = (): ZooDay => ({ visitors: 0, takings: 0, feed: 0 });
const $ = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

export class ZooBook {
  private books: Book[] = [];
  private lastHour = -1;
  /** Something changed: `pl` whose money moved (its save), and the room's save. */
  onChange: (pl?: Player) => void = () => {};

  /** The animals in the world, kept to the pens (game/zoo/zooStock.ts). */
  private stock: ZooStock;
  private stockAt = 0;
  /** The office windows, and whether a till's been robbed since the last word went out. */
  readonly tills: ZooTills;
  private robbed = false;
  /** Its staff: census residents on the roster's posts (game/zoo/zooCrew.ts). */
  readonly crew: ZooCrew;
  /** Its visitors walking the grounds (game/zoo/zooVisitors.ts). */
  readonly visitors: ZooVisitors;

  constructor(private w: World, saved: SavedZoo[] | undefined, private ownerName: (key: string) => string) {
    this.stock = new ZooStock(w);
    this.tills = new ZooTills(w);
    this.crew = new ZooCrew(w);
    this.visitors = new ZooVisitors(w);
    (w.city.grounds ?? []).forEach((g, k) => {
      const service = SERVICES[w.city.services[g.place]?.spec], spec = service?.zoo;
      if (!spec || !g.office) return;
      const s = saved?.find((b) => b.k === k);
      const b: Book = {
        k, g, spec, owner: s?.owner ?? null, ticket: s?.ticket ?? spec.ticket.start, till: s?.till ?? 0,
        today: s?.today ?? blankDay(), yesterday: s?.yesterday ?? null,
        pens: startPens(spec, g, service.exhibits ?? [], s?.pens), arrivals: [], carry: 0,
        staff: s?.staff ? { ...Object.fromEntries(spec.staff.map((j) => [j.id, 0])), ...s.staff } : startStaff(spec),
        stands: startStands(spec, g, s?.stands),
      };
      this.rewell(b);
      this.books.push(b);
      this.crew.sync(b);
      b.pens.forEach((pen, p) => this.stock.set(k, p, g.pens[p], pen.animal, pen.count, false));
    });
    solidStands(w, this.books);
  }

  /** Each zoo as the property app lists it (game/sellow.ts): its place (City.services id), price,
   *  owner (profile key) and yesterday's takings. */
  listings(): { k: number; place: number; price: number; owner: string | null; takings: number }[] {
    return this.books.map((b) => ({ k: b.k, place: b.g.place, price: b.spec.price, owner: b.owner, takings: b.yesterday?.takings ?? 0 }));
  }

  /** A player's zoo changes hands (sold to another player in the property app, game/sellowDeals.ts):
   *  its till, books and staff go with it. */
  transfer(k: number, to: string): void {
    const b = this.books.find((x) => x.k === k);
    if (!b) return;
    b.owner = to;
    this.onChange();
    this.sendAll();
  }

  /** A character started over (server/startOver.ts): their zoo is for sale again, its animals and
   *  stands with it, its till emptied and its staff back to a new owner's. */
  release(key: string): void {
    const mine = this.books.filter((b) => b.owner === key);
    for (const b of mine) { b.owner = null; b.till = 0; b.staff = startStaff(b.spec); this.crew.sync(b); }
    if (mine.length) { this.onChange(); this.sendAll(); }
  }

  save(): SavedZoo[] {
    return this.books.map(({ k, owner, ticket, till, today, yesterday, pens, staff, stands }) => ({ k, owner, ticket, till, today, yesterday, pens: savePens(pens), staff, stands }));
  }

  /** How the keepers can look after the zoo's animals, all told. */
  private careOf(b: Book): number { return care(b.spec, b.staff, b.pens.reduce((n, p) => n + p.count, 0)); }

  /** Each pen's wellbeing over again (its habitat, its sick, the keepers' care). */
  private rewell(b: Book): void {
    const c = this.careOf(b);
    for (const pen of b.pens) pen.well = wellbeing(b.spec, pen, c).well;
  }

  /** The zoo pays: out of the till first, then the owner's own money. */
  private payer(b: Book, pl: Player) {
    return (cost: number): boolean => {
      if (Math.max(0, b.till) + pl.cash + pl.bank < cost) return false;
      const fromTill = Math.min(Math.max(0, b.till), cost);
      b.till -= fromTill;
      take(pl, cost - fromTill);
      return true;
    };
  }

  private bookOf(k: number): Book | undefined { return this.books.find((b) => b.k === k); }
  private ownerOf(b: Book): Player | undefined {
    if (!b.owner) return undefined;
    for (const pl of this.w.players.values()) if (pl.ownerKey === b.owner) return pl;
    return undefined;
  }

  /** At the office, on foot. */
  private near(pl: Player, b: Book): boolean {
    const p = this.w.peds.get(pl.pid);
    const o = b.g.office!;
    return !!p && !p.dead && !p.vehicle && Math.hypot(p.body.x - o.x, p.body.y - o.y) <= REACH;
  }

  /** Buys a zoo, at its office or in the listings app: what went wrong, or null. */
  buy(pl: Player, k: number): string | null {
    const b = this.bookOf(k);
    if (!b) return 'No such zoo.';
    if (b.owner) return b.owner === pl.ownerKey ? 'It\'s already yours.' : 'It\'s not for sale.';
    if (pl.cash + pl.bank < b.spec.price) return `The zoo is ${$(b.spec.price)}. You haven't got it.`;
    take(pl, b.spec.price);
    b.owner = pl.ownerKey;
    b.till = 0;
    b.staff = startStaff(b.spec);
    this.crew.sync(b);
    this.w.notify('info', `${pl.name} bought ${this.name(b)}`);
    this.rewell(b);
    this.onChange(pl);
    this.sendAll();
    return null;
  }

  /** A message from the office: what went wrong, or null. */
  handle(pl: Player, m: { op: string; g: number; n?: number; p?: number; s?: string }): string | null {
    const b = this.bookOf(Number(m.g));
    if (!b) return 'No such zoo.';
    if (!this.near(pl, b)) return 'Go to the zoo office first.';
    const mine = b.owner === pl.ownerKey;
    switch (m.op) {
      case 'buy': return this.buy(pl, b.k);
      case 'ticket': {
        if (!mine) return 'Only the owner sets the prices.';
        const n = Math.round(Number(m.n));
        if (!Number.isFinite(n) || n < 0 || n > b.spec.ticket.max) return 'No such price.';
        b.ticket = n;
        break;
      }
      case 'collect': {
        if (!mine) return 'That\'s not your till.';
        if (b.till <= 0) return b.till < 0 ? `The till owes ${$(-b.till)} for feed.` : 'The till is empty.';
        this.w.earn(pl, b.till);
        this.w.notify('money', `+${$(b.till)} from ${this.name(b)}`, pl);
        b.till = 0;
        break;
      }
      case 'animal': case 'habitat': {
        if (!mine) return 'Only the owner runs the zoo.';
        const p = Number(m.p), pen = b.pens[p];
        if (!pen) return 'No such pen.';
        const err = m.op === 'animal'
          ? stock(b.spec, pen, String(m.s), Math.round(Number(m.n)), this.payer(b, pl), (sum) => { b.till += sum; })
          : works(b.spec, pen, String(m.s), this.payer(b, pl));
        if (err) return err;
        if (m.op === 'animal') this.stock.set(b.k, p, b.g.pens[p], pen.animal, pen.count, true);
        break;
      }
      case 'staff': {
        if (!mine) return 'Only the owner runs the zoo.';
        const j = b.spec.staff.find((x) => x.id === m.s), n = Math.round(Number(m.n)), on = j ? b.staff[j.id] ?? 0 : 0;
        if (!j || (n !== 1 && n !== -1)) return 'No such job.';
        if (n > 0 && on >= j.most) return `The zoo has work for ${j.most} at most.`;
        if (n < 0 && on <= 0) return `There's nobody on as ${j.name.toLowerCase()}.`;
        b.staff[j.id] = on + n;
        this.crew.sync(b); // someone looking for work taken on, or the last one taken on let go
        break;
      }
      case 'stand': {
        if (!mine) return 'Only the owner runs the zoo.';
        const err = standWorks(b.spec, b.stands, Number(m.p), String(m.s ?? ''), this.payer(b, pl));
        if (err) return err;
        this.crew.sync(b); // a counter's vendor hired, or let go with their stand
        solidStands(this.w, this.books);
        break;
      }
      default: return null;
    }
    this.rewell(b);
    this.onChange(pl);
    this.sendAll();
    return null;
  }

  private name(b: Book): string { return this.w.city.services[b.g.place]?.name ?? 'the zoo'; }

  update(): void {
    const hour = Math.floor(this.w.gameMinutes / 60) % 24;
    if (this.lastHour >= 0 && hour !== this.lastHour) this.hourly(hour);
    // Started mid-day (the room loaded): this hour's visitors are already in (nothing taken for them).
    if (this.lastHour < 0) for (const b of this.books) if (!b.arrivals.length && isOpen(b.spec, hour)) b.arrivals = [Math.floor(perDay(b.spec, b.pens, b.ticket, b.stands) * hourShare(b.spec, hour))];
    this.lastHour = hour;
    // The office window, every tick (a hold-up takes the till a little at a time).
    const tills = this.books.map((b) => b.till);
    this.tills.update(this.books.map((b) => ({ k: b.k, g: b.g, spec: b.spec, owner: b.owner, name: this.name(b), clerk: this.crew.atWork(b, 'sell')[0], guards: this.crew.atWork(b, 'guard'), get till() { return b.till; }, set till(n) { b.till = n; } })));
    if (this.books.some((b, i) => b.till !== tills[i])) this.robbed = true;
    if (this.w.time - this.stockAt < 1) return;
    this.stockAt = this.w.time;
    this.crew.update(this.books);
    this.visitors.update(this.books.map((b) => ({ ...b, inside: b.arrivals.reduce((a, n) => a + n, 0), open: isOpen(b.spec, hour) })));
    if (this.robbed) { this.robbed = false; this.onChange(); this.sendAll(); }
    this.stock.update((k) => !!this.bookOf(k)?.owner, (k, p) => this.died(k, p));
  }

  /** An owned zoo's animal has died: one fewer in the book, and the owner's told. */
  private died(k: number, p: number): void {
    const b = this.bookOf(k), pen = b?.pens[p];
    if (!b || !pen || pen.count <= 0) return;
    pen.count--;
    pen.sick = Math.min(pen.sick, pen.count);
    this.rewell(b);
    this.stock.set(k, p, b.g.pens[p], pen.animal, pen.count, false);
    const owner = this.ownerOf(b);
    const name = VEHICLES.find((v) => v.id === pen.animal)?.name ?? pen.animal;
    if (owner) this.w.notify('warn', `One of the zoo's animals is dead: a ${name.toLowerCase()}.`, owner);
    this.onChange();
    this.sendAll();
  }

  /** The hour just begun: visitors in (and out), the gate's takings; at midnight the feed and the day's books. */
  private hourly(hour: number): void {
    for (const b of this.books) {
      const owner = this.ownerOf(b);
      if (hour === 0) {
        if (owner) { b.today.feed = feedBill(b.spec, b.pens); b.till -= b.today.feed; this.night(b, owner); }
        b.yesterday = b.today;
        b.today = blankDay();
      }
      // Visitors come in through the hour's share of the day (the fractions carried over); they stay
      // a couple of hours (the longer for the stands); the gates shut at closing and everyone's out.
      const want = perDay(b.spec, b.pens, b.ticket, b.stands) * hourShare(b.spec, hour) + b.carry;
      const n = Math.floor(want);
      b.carry = want - n;
      if (!isOpen(b.spec, hour)) b.carry = 0;
      b.arrivals.push(n);
      while (b.arrivals.length > Math.ceil(STAY_HOURS + standStay(b.spec, b.stands))) b.arrivals.shift();
      if (!isOpen(b.spec, hour)) b.arrivals = [];
      b.today.visitors += n;
      if (!owner) continue;
      // The gate, and the counters whose vendors are on.
      const sold = standSales(b.spec, b.stands, n, (slot) => this.crew.standOn(b, slot));
      b.today.takings += n * b.ticket; b.till += n * b.ticket + sold;
      if (sold) b.today.stands = (b.today.stands ?? 0) + sold;
      this.escapes(b, owner);
    }
    this.onChange();
    this.sendAll();
  }

  /** Unhappy animals getting out (game/zoo/zooEscape.ts): off the book; the owner and the town hear. */
  private escapes(b: Book, owner: Player): void {
    const got = tryEscapes(this.w, b.k, b.g, b.pens, this.crew.onShift(b, 'guard'), this.stock);
    if (!got.length) return;
    this.rewell(b);
    for (const [, a] of got) {
      const name = (VEHICLES.find((v) => v.id === a)?.name ?? a).toLowerCase();
      this.w.notify('warn', `A ${name} has got out of ${this.name(b)}!`, owner);
      for (const pl of this.w.players.values()) if (pl !== owner) this.w.notify('warn', `A ${name} is loose by ${this.name(b)}.`, pl);
    }
  }

  /** After the feed: wages, the sick, new cases (game/zoo/zooNight.ts); the owner hears how it went. */
  private night(b: Book, owner: Player): void {
    // The stands' vendors are paid first (what there is), then the zoo's own staff.
    const money = Math.max(0, b.till) + owner.cash + owner.bank, vendors = Math.min(standWages(b.spec, b.stands), money);
    const report = overnight(b.spec, b.pens, b.staff, money - vendors, (p) => this.w.rng.chance(p));
    this.payer(b, owner)(report.wages + vendors);
    b.today.wages = report.wages + vendors;
    if (report.quit.length) this.crew.sync(b); // those who walked out are out of work
    for (const [p] of report.died) this.stock.set(b.k, p, b.g.pens[p], b.pens[p].animal, b.pens[p].count, false);
    this.rewell(b);
    const job = (id: string, n: number) => { const j = b.spec.staff.find((x) => x.id === id); return `${n} ${(j?.name ?? id).toLowerCase()}${n > 1 ? 's' : ''}`; };
    const animal = (id: string) => (VEHICLES.find((v) => v.id === id)?.name ?? id).toLowerCase();
    const bad = [
      ...(report.quit.length ? [`${report.quit.map(([id, n]) => job(id, n)).join(' and ')} walked out: there was nothing to pay them with`] : []),
      ...report.died.map(([, a]) => `a sick ${animal(a)} died`),
      ...(report.fell ? [`${report.fell} animal${report.fell > 1 ? 's' : ''} fell sick`] : []),
    ];
    if (bad.length) this.w.notify('warn', `${this.name(b)} overnight: ${bad.join('; ')}.`, owner);
    if (report.cured) this.w.notify('info', `The vet treated ${report.cured} sick animal${report.cured > 1 ? 's' : ''}.`, owner);
  }

  private view(b: Book, pl: Player): ZooView {
    const mine = !!b.owner && b.owner === pl.ownerKey;
    const hour = Math.floor(this.w.gameMinutes / 60) % 24;
    return {
      owner: b.owner ? this.ownerName(b.owner) : null, mine, ticket: b.ticket, open: isOpen(b.spec, hour),
      inside: b.arrivals.reduce((a, n) => a + n, 0), till: mine ? b.till : 0,
      today: b.today, yesterday: b.yesterday, pens: b.pens, staff: b.staff, care: this.careOf(b), stands: b.stands,
    };
  }

  sendTo(pl: Player): void { for (const b of this.books) pl.send({ t: 'zoo', g: b.k, v: this.view(b, pl) } satisfies S2C); }
  sendAll(): void { for (const pl of this.w.players.values()) this.sendTo(pl); }
}
