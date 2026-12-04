// A fishing harbour's premises (ZoneSpec.premises, world/harbourLots.ts) by their fronts: where the
// wall with the door is and which way is out from it, for what's laid out about them (the client's
// dressing, render/harbourPremises.ts; the market's stalls, world/fishMarket.ts).
import type { Rect } from '../math';
import { ZONES } from '../packs';
import type { PremisesSpec } from '../packs/types';
import { type City, DIR_VEC, type Lot } from './cityTypes';

/** A premises' front: `P(a, o)` is the map point `a` along the frontage and `o` out from its wall;
 *  `lo`..`hi` the wall's span along, `deep` the building's depth, `room` from the wall to the lot's
 *  edge, `out` the angle out from the wall, `side` the angle along it; `bi` the building's index. */
export interface Front {
  lot: Lot; spec: PremisesSpec; b: Rect; bi: number; h: number; dx: number; dy: number;
  lo: number; hi: number; deep: number; room: number; out: number; side: number;
  P(a: number, o: number): [number, number];
}

export function premisesFronts(city: City): Front[] {
  const out: Front[] = [];
  for (const lot of city.lots) {
    if (lot.premises === undefined || !lot.building || lot.front < 0) continue;
    const spec = ZONES[lot.zone]?.premises?.[lot.premises];
    if (!spec) continue;
    const b = lot.building.rect, [dx, dy] = DIR_VEC[lot.front], along = dy !== 0;
    const wall = dx > 0 ? b.x1 : dx < 0 ? b.x0 : dy > 0 ? b.y1 : b.y0;
    const edge = dx > 0 ? lot.rect.x1 : dx < 0 ? lot.rect.x0 : dy > 0 ? lot.rect.y1 : lot.rect.y0;
    out.push({
      lot, spec, b, bi: city.buildings.indexOf(lot.building), h: lot.building.h, dx, dy,
      lo: along ? b.x0 : b.y0, hi: along ? b.x1 : b.y1, deep: along ? b.y1 - b.y0 : b.x1 - b.x0,
      room: Math.abs(edge - wall), out: Math.atan2(dy, dx), side: along ? 0 : Math.PI / 2,
      P: (a, o) => along ? [a, wall + dy * o] : [wall + dx * o, a],
    });
  }
  return out;
}
