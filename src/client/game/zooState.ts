// Each zoo's office as the server last said (server game/zoo/zooBook.ts, protocol S2C 'zoo'), and the
// pack's spec for it. Read by the office screen (hud/zooOffice.ts) and its plan (hud/zooPlan.ts).
import { SERVICES } from '../../shared/packs';
import type { ZooSpec } from '../../shared/packs/zooTypes';
import type { City } from '../../shared/world/cityTypes';
import type { ZooView } from '../../shared/zoo/view';

const zoos = new Map<number, ZooView>();

export const zooOf = (g: number): ZooView | null => zoos.get(g) ?? null;
export function setZoo(g: number, v: ZooView): void { zoos.set(g, v); }

/** The pack's spec for grounds `g` (null: not a zoo you can own). */
export function zooSpecOf(city: City, g: number): ZooSpec | null {
  const grounds = city.grounds?.[g];
  const place = grounds ? city.services[grounds.place] : undefined;
  return (place && SERVICES[place.spec]?.zoo) || null;
}
