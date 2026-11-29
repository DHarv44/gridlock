import { WORLD } from './worldSpec';
import type { City } from './cityTypes';
import { lotLayout } from './parkingLayout';

interface Yard {
  lot: number; x: number; y: number; fx: number; fy: number;
  bays: number[];
  reserved: number[];
  standby: { x: number; y: number; angle: number };
}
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
      if (!layout || site.service !== undefined || site.property !== undefined || layout.count < 4 || bays.length <= 4) continue;
      const score = Math.hypot(layout.x - cx, layout.y - cy);
      if (score >= best) continue;
      // Four adjacent stalls form one 11.6 m longitudinal bay for the 8.8 m flatbed.
      const reserved = bays.filter((_, i) => i < 4 * layout.rows && i % layout.rows === 0);
      const first = city.parking[reserved[0]], last = city.parking[reserved[3]];
      const standby = { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2,
        angle: Math.atan2(layout.fy, layout.fx) };
      best = score;
      yard = { lot, bays: bays.filter(i => !reserved.includes(i)), reserved, standby, ...layout };
    }
  }
  yards.set(city, yard);
  return yard;
}
