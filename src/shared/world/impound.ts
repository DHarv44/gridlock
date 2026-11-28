import { WORLD } from './worldSpec';
import type { City } from './cityTypes';
import { lotLayout } from './parkingLayout';

interface Yard { lot: number; x: number; y: number; fx: number; fy: number; bays: number[] }
const yards = new WeakMap<City, Yard | null>();

/** Dedicate a street-facing public car park near the centre of Bayhaven. */
export function impound(city: City): Yard | null {
  if (yards.has(city)) return yards.get(city)!;
  let yard: Yard | null = null;
  if (WORLD.modern) {
    const groups = new Map<number, number[]>();
    city.parking.forEach((spot, i) => {
      if (spot.lot === undefined) return;
      const list = groups.get(spot.lot) ?? [];
      list.push(i);
      groups.set(spot.lot, list);
    });
    let best = Infinity;
    const cx = city.xs[Math.floor(city.xs.length / 2)].pos, cy = city.ys[Math.floor(city.ys.length / 2)].pos;
    for (const [lot, bays] of groups) {
      const site = city.lots[lot], layout = lotLayout(site);
      if (!layout || site.service !== undefined || site.property !== undefined || bays.length < 4) continue;
      const score = Math.hypot(layout.x - cx, layout.y - cy);
      if (score < best) { best = score; yard = { lot, bays, ...layout }; }
    }
  }
  yards.set(city, yard);
  return yard;
}
