import { WORLD } from './worldSpec';
import type { City } from './cityTypes';
import { lotLayout } from './parkingLayout';

type Pose = { x: number; y: number; angle: number };
export interface Yard {
  lot: number; x: number; y: number; fx: number; fy: number;
  bays: number[];
  reserved: number[];
  standby: Pose;
  heavyStand: number[]; heavyStandby: Pose;
  heavyBay: number[]; heavyDrop: Pose;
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
      if (!layout || site.service !== undefined || site.property !== undefined || layout.rows !== 2 || layout.count < 8) continue;
      const score = Math.hypot(layout.x - cx, layout.y - cy);
      if (score >= best) continue;
      // Four adjacent stalls form one longitudinal bay for the flatbed.
      const reserved = bays.filter((_, i) => i < 4 * layout.rows && i % layout.rows === 0);
      const first = city.parking[reserved[0]], last = city.parking[reserved[3]];
      const standby = { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2,
        angle: Math.atan2(layout.fy, layout.fx) };
      const row = (first: number, count: number, side: number) =>
        bays.filter((_, i) => i % 2 === side && i >= 2 * first && i < 2 * (first + count));
      const centre = (indices: number[], angle: number) => {
        const a = city.parking[indices[0]], b = city.parking[indices[indices.length - 1]];
        return { x: (a.x+b.x)/2, y: (a.y+b.y)/2, angle };
      };
      const heavyStand = row(layout.count-3, 3, 0);
      const heavyBay = row(layout.count-7, 4, 1);
      const heavyStandby = centre(heavyStand, standby.angle);
      const heavyDrop = centre(heavyBay, standby.angle + Math.PI);
      const special = new Set([...reserved, ...heavyStand, ...heavyBay]);
      best = score;
      yard = { lot, bays: bays.filter(i => !special.has(i)), reserved, standby, heavyStand, heavyStandby, heavyBay, heavyDrop, ...layout };
    }
  }
  yards.set(city, yard);
  return yard;
}
