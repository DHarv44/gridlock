// A harbour market's buyers' vans at its hours (PremisesSpec.market, world/fishMarket.ts): drawn up on
// the wharf from opening through the morning rush. Population keeps them like the moored boats, only
// while those hours last; out of hours they go once nobody's by. (The market's traders and buyers
// themselves are residents at their posts on their trades' shifts: world/harbourCrew.ts.)
import { vehicleIndex } from '../../../shared/packs';
import type { WeightedId } from '../../../shared/packs/types';
import { markets } from '../../../shared/world/fishMarket';
import type { World } from '../world';

/** Hours of the day, from and until. */
export type Hours = [number, number];

export const inHours = (hour: number, [a, b]: Hours) => (a <= b ? hour >= a && hour < b : hour >= a || hour < b);

/** The `n`th of a weighted list, spread evenly through it (the same each time). */
function nth(list: WeightedId[], n: number): string {
  const total = list.reduce((s, e) => s + e.weight, 0);
  let r = ((n * 0.618034) % 1) * total;
  for (const e of list) if ((r -= e.weight) < 0) return e.id;
  return list[list.length - 1].id;
}

export function marketVans(w: World): { x: number; y: number; angle: number; type: number; leash: number; hours: Hours }[] {
  return markets(w.city).flatMap(m =>
    m.vans.map((v, n) => ({ ...v, type: vehicleIndex(nth(m.spec.vans, n + 1)), leash: 15, hours: [m.spec.open, m.spec.rush] as Hours })));
}
