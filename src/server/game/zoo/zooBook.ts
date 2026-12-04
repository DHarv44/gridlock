// The zoos' books (docs/ZOO.md): a zoo in the city's grounds (world/grounds.ts) whose service has a
// `zoo` spec can be bought at its office. Its owner sets the ticket and collects the till there.
// By the hour, while the gates are open, visitors come in (shared/zoo/attendance.ts) and, while the
// owner's in town (as a business's income, systems/business.ts), pay at the gate. At midnight the
// day's feed comes out of the till and the day's books close.
import { SERVICES } from '../../../shared/packs';
import type { ZooSpec } from '../../../shared/packs/zooTypes';
import type { S2C } from '../../../shared/protocol';
import { feedBill, hourShare, isOpen, type PenStock, perDay, STAY_HOURS } from '../../../shared/zoo/attendance';
import type { ZooDay, ZooView } from '../../../shared/zoo/view';
import type { Grounds } from '../../../shared/world/grounds';
import type { Player } from '../entities';
import type { World } from '../world';
import { take } from '../systems/barSeats';

/** How near the office you must be to work it (m). */
const REACH = 4;

/** One zoo's book as it's saved. */
export interface SavedZoo { k: number; owner: string | null; ticket: number; till: number; today: ZooDay; yesterday: ZooDay | null }

interface Book extends SavedZoo { g: Grounds; spec: ZooSpec; pens: PenStock[]; arrivals: number[]; carry: number }

const blankDay = (): ZooDay => ({ visitors: 0, takings: 0, feed: 0 });
const $ = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

export class ZooBook {
  private books: Book[] = [];
  private lastHour = -1;
  /** Something changed: `pl` whose money moved (its save), and the room's save. */
  onChange: (pl?: Player) => void = () => {};

  constructor(private w: World, saved: SavedZoo[] | undefined, private ownerName: (key: string) => string) {
    (w.city.grounds ?? []).forEach((g, k) => {
      const spec = SERVICES[w.city.services[g.place]?.spec]?.zoo;
      if (!spec || !g.office) return;
      const s = saved?.find((b) => b.k === k);
      this.books.push({
        k, g, spec, owner: s?.owner ?? null, ticket: s?.ticket ?? spec.ticket.start, till: s?.till ?? 0,
        today: s?.today ?? blankDay(), yesterday: s?.yesterday ?? null,
        pens: g.pens.map((p) => ({ animal: p.animal, count: p.count })), arrivals: [], carry: 0,
      });
    });
  }

  save(): SavedZoo[] {
    return this.books.map(({ k, owner, ticket, till, today, yesterday }) => ({ k, owner, ticket, till, today, yesterday }));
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

  /** A message from the office: what went wrong, or null. */
  handle(pl: Player, m: { op: string; g: number; n?: number }): string | null {
    const b = this.bookOf(Number(m.g));
    if (!b) return 'No such zoo.';
    if (!this.near(pl, b)) return 'Go to the zoo office first.';
    const mine = b.owner === pl.ownerKey;
    switch (m.op) {
      case 'buy': {
        if (b.owner) return mine ? 'It\'s already yours.' : 'It\'s not for sale.';
        if (pl.cash + pl.bank < b.spec.price) return `The zoo is ${$(b.spec.price)}. You haven't got it.`;
        take(pl, b.spec.price);
        b.owner = pl.ownerKey;
        b.till = 0;
        this.w.notify('info', `${pl.name} bought ${this.name(b)}`);
        break;
      }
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
      default: return null;
    }
    this.onChange(pl);
    this.sendAll();
    return null;
  }

  private name(b: Book): string { return this.w.city.services[b.g.place]?.name ?? 'the zoo'; }

  update(): void {
    const hour = Math.floor(this.w.gameMinutes / 60) % 24;
    if (this.lastHour >= 0 && hour !== this.lastHour) this.hourly(hour);
    this.lastHour = hour;
  }

  /** The hour just begun: visitors in (and out), the gate's takings; at midnight the feed and the day's books. */
  private hourly(hour: number): void {
    for (const b of this.books) {
      const owner = this.ownerOf(b);
      if (hour === 0) {
        if (owner) { b.today.feed = feedBill(b.spec, b.pens); b.till -= b.today.feed; }
        b.yesterday = b.today;
        b.today = blankDay();
      }
      // Visitors come in through the hour's share of the day (the fractions carried over); they stay
      // a couple of hours; the gates shut at closing and everyone's out.
      const want = perDay(b.spec, b.pens, b.ticket) * hourShare(b.spec, hour) + b.carry;
      const n = Math.floor(want);
      b.carry = want - n;
      if (!isOpen(b.spec, hour)) b.carry = 0;
      b.arrivals.push(n);
      if (b.arrivals.length > Math.ceil(STAY_HOURS)) b.arrivals.shift();
      if (!isOpen(b.spec, hour)) b.arrivals = [];
      b.today.visitors += n;
      if (owner) { b.today.takings += n * b.ticket; b.till += n * b.ticket; }
    }
    this.onChange();
    this.sendAll();
  }

  private view(b: Book, pl: Player): ZooView {
    const mine = !!b.owner && b.owner === pl.ownerKey;
    const hour = Math.floor(this.w.gameMinutes / 60) % 24;
    return {
      owner: b.owner ? this.ownerName(b.owner) : null, mine, ticket: b.ticket, open: isOpen(b.spec, hour),
      inside: b.arrivals.reduce((a, n) => a + n, 0), till: mine ? b.till : 0,
      today: b.today, yesterday: b.yesterday, pens: b.pens,
    };
  }

  sendTo(pl: Player): void { for (const b of this.books) pl.send({ t: 'zoo', g: b.k, v: this.view(b, pl) } satisfies S2C); }
  sendAll(): void { for (const pl of this.w.players.values()) this.sendTo(pl); }
}
