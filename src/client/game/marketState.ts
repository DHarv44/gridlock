// Market days on the client (world/market.ts): on each snapshot, from the game day and time it
// carries, the squares' stalls go up or come down (render/marketView.ts) and are solid or not (the
// world's 'market' layer of placed boxes, as the server has them).
import type { City } from '../../shared/world/cityTypes';
import type { StaticWorld } from '../../shared/world/collision';
import { marketBoxes, marketOn, marketSquares, marketState } from '../../shared/world/market';
import { showMarket } from '../render/marketView';

let shown: string | null = null, shownIn: City | null = null;

export function syncMarket(city: City, statics: StaticWorld, day: number | undefined, minute: number): void {
  if (day === undefined || !marketSquares(city).length) return;
  const state = marketState(city, day, minute);
  if (state === shown && city === shownIn) return;
  shown = state;
  shownIn = city;
  statics.placed.set(marketBoxes(city, day, minute), 'market');
  for (const s of marketSquares(city)) showMarket(s.square, marketOn(s.square, day, minute));
}
