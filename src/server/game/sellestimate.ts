// Sellestimate (PLAN section O, Sellow slice 2): what any place in town is worth, listed or not.
// Each district has a market that drifts a little each game day (pulled back toward 1) and a crime
// discount: the heat of the crimes done there (systems/wanted.ts crime()), fading day by day. A
// place's Sellestimate is its price (whatever its source asks: housing.ts, firms.ts, a property's,
// a ranch's) × its district's market × the crime discount, plus what's been done to it (things put
// down in a home; a business's takings). A day's districts are kept (RULES.listings.estimate.days),
// so every listing has a price history without one kept per listing.
import { CRIMES, DISTRICTS, RULES } from '../../shared/packs';
import type { CrimeKind } from '../../shared/packs/types';
import { Rng } from '../../shared/rng';
import type { World } from './world';

/** Saved: the day last settled, each district's market and crime, and the days kept (oldest first,
 *  each a factor per district). */
export interface SavedEstimates { day: number; market: number[]; crime: number[]; days: number[][] }

const round = (n: number) => (n >= 10000 ? Math.round(n / 500) * 500 : Math.round(n / 50) * 50);
const tuning = () => RULES.listings.estimate;

export class Sellestimate {
  private market: number[];
  private heat: number[];
  private days: number[][];
  private day: number;

  constructor(private w: World, saved?: SavedEstimates) {
    const n = DISTRICTS.length;
    const fit = (a: number[] | undefined, fill: number) => Array.from({ length: n }, (_, i) => a?.[i] ?? fill);
    this.market = fit(saved?.market, 1);
    this.heat = fit(saved?.crime, 0);
    this.days = (saved?.days ?? []).map((d) => fit(d, 1));
    this.day = saved?.day ?? w.gameDay;
    // A new city's markets have a past: the days before it, made up the same way.
    if (!saved) for (let day = this.day - tuning().days + 1; day <= this.day; day++) { this.days.push(this.factors()); this.move(day); }
  }

  save(): SavedEstimates {
    const r3 = (v: number) => Math.round(v * 1000) / 1000;
    return { day: this.day, market: this.market.map(r3), crime: this.heat.map((v) => Math.round(v)), days: this.days.map((d) => d.map(r3)) };
  }

  /** A crime in town: its heat counts against the district's prices. */
  crime(kind: CrimeKind, x: number, y: number): void {
    const d = this.w.map.districtAt(x, y);
    if (d >= 0 && d < this.heat.length) this.heat[d] += CRIMES[kind]?.heat ?? 0;
  }

  /** Once a game day (called often): the day that ended is kept, crime fades, each district's
   *  market moves. */
  update(): void {
    while (this.day < this.w.gameDay) {
      this.days.push(this.factors());
      this.day++;
      this.move(this.day);
    }
    const keep = tuning().days - 1;
    if (this.days.length > keep) this.days.splice(0, this.days.length - keep);
  }

  /** A new day's markets: crime fades, each district's market drifts (seeded by the day). */
  private move(day: number): void {
    const t = tuning();
    for (let d = 0; d < this.market.length; d++) {
      this.heat[d] *= t.crimeKeep;
      const rng = new Rng(this.w.seed ^ Math.imul(day, 0x2545f491) ^ Math.imul(d + 1, 0x9e3779b1));
      const step = (rng.next() + rng.next() + rng.next() - 1.5) * 2 * t.drift;
      this.market[d] = Math.max(0.6, Math.min(1.6, this.market[d] + step + (1 - this.market[d]) * t.revert));
    }
  }

  /** Each district's factor today: its market × its crime discount. */
  private factors(): number[] {
    const t = tuning();
    return this.market.map((m, d) => m * Math.max(t.crimeFloor, 1 - this.heat[d] * t.crimePer));
  }

  /** The same fading crime pressure that affects local home values. */
  crimeHeat(lot: number): number { return this.heat[this.districtOf(lot)] ?? 0; }

  /** The district a lot's in. */
  districtOf(lot: number): number { return this.w.city.blocks[this.w.city.lots[lot].block]?.district ?? 0; }

  /** A place's Sellestimate: its price in its district today, plus what's been done to it. */
  value(price: number, district: number, extra = 0): number {
    return round(price * (this.factors()[district] ?? 1) + extra);
  }

  /** What's been done to a place: `items` things put down in it, `takings` a day. */
  extra(items = 0, takings = 0): number {
    const t = tuning();
    return Math.min(t.items, items * t.item) + Math.max(0, takings) * t.takingsDays;
  }

  /** Each district's factor over the days kept, oldest first (today's last): a listing's history is
   *  its Sellestimate scaled by these. */
  trends(): number[][] {
    const today = this.factors();
    return DISTRICTS.map((_, d) => [...this.days.map((day) => day[d]), today[d]].slice(-tuning().days));
  }
}
