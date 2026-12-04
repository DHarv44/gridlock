// Each zoo's office as the server last said (server game/zoo/zooBook.ts, protocol S2C 'zoo'), and the
// pack's spec for it. Read by the office screen (hud/zooOffice.ts) and its plan (hud/zooPlan.ts).
import { SERVICES } from '../../shared/packs';
import type { ZooSpec } from '../../shared/packs/zooTypes';
import type { City } from '../../shared/world/cityTypes';
import type { Box2 } from '../../shared/world/shapes';
import { zooStandBoxes } from '../../shared/zoo/stands';
import type { ZooView } from '../../shared/zoo/view';

const zoos = new Map<number, ZooView>();
/** Told when a zoo's view comes in (render/zooPens.ts redraws its pens from it). */
let listener: ((g: number) => void) | null = null;

export const zooOf = (g: number): ZooView | null => zoos.get(g) ?? null;
export function setZoo(g: number, v: ZooView): void { zoos.set(g, v); listener?.(g); }
export function onZooView(fn: ((g: number) => void) | null): void { listener = fn; }

/** What every zoo's stands collide as, as the views have them (the server's the same: game/zoo/zooStands.ts). */
export function standBoxes(city: City): Box2[] {
  const out: Box2[] = [];
  for (const [g, v] of zoos) {
    const grounds = city.grounds?.[g], spec = zooSpecOf(city, g);
    if (grounds && spec) out.push(...zooStandBoxes(grounds, spec, v.stands ?? []));
  }
  return out;
}

/** The pack's spec for grounds `g` (null: not a zoo you can own). */
export function zooSpecOf(city: City, g: number): ZooSpec | null {
  const grounds = city.grounds?.[g];
  const place = grounds ? city.services[grounds.place] : undefined;
  return (place && SERVICES[place.spec]?.zoo) || null;
}
