// Market days on the town squares (SquareSpec.market): on its days of the game's week, from its
// opening hour to its closing, the stalls its layout pitches (world/squareLayout.ts, world/stalls.ts)
// are up, solid, and kept by residents (server systems/market.ts); otherwise the pitches are grass.
// The same on the server and the client (which has the game day from the snapshot). Pure.
import { weekday } from '../gameTime';
import { SQUARES } from '../packs';
import type { City, Place } from './cityTypes';
import { parkPlan } from './parkLayout';
import type { Box2 } from './shapes';
import { type Stall, stallBox } from './stalls';

export { DAY_NAMES } from '../gameTime';

export interface MarketSquare { lot: number; square: number; stalls: Stall[] }

const cache = new WeakMap<City, MarketSquare[]>();

/** The squares with a market, and their stalls' pitches. */
export function marketSquares(city: City): MarketSquare[] {
  let out = cache.get(city);
  if (out) return out;
  out = [];
  for (const lot of city.lots) {
    if (lot.square === undefined || !SQUARES[lot.square]?.market) continue;
    const stalls = parkPlan(lot)?.stalls ?? [];
    if (stalls.length) out.push({ lot: lot.id, square: lot.square, stalls });
  }
  cache.set(city, out);
  return out;
}

/** Whether square `square`'s market is up on game day `day` at `minute`. */
export function marketOn(square: number, day: number, minute: number): boolean {
  const m = SQUARES[square]?.market;
  if (!m) return false;
  return m.days.includes(weekday(day)) && minute >= m.open * 60 && minute < m.close * 60;
}

// Counter numbers stay fixed across opening and closing, even on days only one square trades.
export interface MarketCounter extends Place { square: number; pitch: number; tag: string }
const counters = new WeakMap<City, MarketCounter[]>();
const trades = ['Greengrocer', 'Flowers and supplies', 'Bread and cheese'];
export function marketCounters(city: City): MarketCounter[] {
  const cached = counters.get(city);
  if (cached) return cached;
  const out: MarketCounter[] = [];
  for (const { lot, square, stalls } of marketSquares(city)) {
    stalls.forEach((s, pitch) => {
      const b = stallBox(s);
      out.push({ id: out.length, lot, square, pitch, verb: 'market', spec: -1, name: trades[s.v],
        tag: 'market:' + s.v, x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 });
    });
  }
  counters.set(city, out);
  return out;
}

export const MARKET_REACH = 2.2;

/** The stalls up now, solid. */
export function marketBoxes(city: City, day: number, minute: number): Box2[] {
  return marketSquares(city).flatMap((s) => (marketOn(s.square, day, minute) ? s.stalls.map(stallBox) : []));
}

/** Which markets are up now, as a key that changes when any opens or closes. */
export const marketState = (city: City, day: number, minute: number): string =>
  marketSquares(city).map((s) => (marketOn(s.square, day, minute) ? 1 : 0)).join('');
