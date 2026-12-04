// A harbour market's early trade at its hours (PremisesSpec.market, world/fishMarket.ts): the keepers
// at their stalls from opening to closing, the buyers at them and their vans on the wharf through the
// morning rush. Population keeps them like the services' guards and the moored boats, only while
// their hours last; out of hours the people walk off into the town and the vans go once nobody's by.
import { pedIndex, vehicleIndex } from '../../../shared/packs';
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

export function marketTrade(w: World): {
  vans: { x: number; y: number; angle: number; type: number; leash: number; hours: Hours }[];
  people: { x: number; y: number; angle: number; arch: number; hours: Hours }[];
} {
  const vans: ReturnType<typeof marketTrade>['vans'] = [], people: ReturnType<typeof marketTrade>['people'] = [];
  for (const m of markets(w.city)) {
    const s = m.spec, day: Hours = [s.open, s.close], rush: Hours = [s.open, s.rush];
    for (const k of m.keepers) people.push({ ...k, arch: pedIndex(s.keeper), hours: day });
    m.buyers.forEach((b, n) => people.push({ ...b, arch: pedIndex(nth(s.buyers, n + 1)), hours: rush }));
    m.vans.forEach((v, n) => vans.push({ ...v, type: vehicleIndex(nth(s.vans, n + 1)), leash: 15, hours: rush }));
  }
  return { vans, people };
}
