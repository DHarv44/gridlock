// Places whose buildings are generated (ServiceSpec.gen: the children's home), not drawn as city
// masses: the client's generator (render/rural/) draws the lot's building from its footprint and its
// lot's front, and it keeps its walk-in (the place's own, or its plain one). `yard` m come off the
// back of the building and are left as the lot's open ground (the generator fences it), clear of
// trees. Runs once the places are laid out, before the trees (world/city.ts). Server and clients both
// run it: arithmetic only.
import type { Rect } from '../math';
import { SERVICES } from '../packs';
import { DIR_VEC, type Lot, type Place } from './cityTypes';

export function generatedPlaces(lots: Lot[], services: Place[], clear: (lot: number, r: Rect) => void): void {
  for (const p of services) {
    const spec = SERVICES[p.spec], lot = lots[p.lot], b = lot?.building;
    if (!spec?.gen || !b || lot.front < 0) continue;
    b.gen = spec.gen;
    const yard = spec.yard ?? 0;
    const [dx, dy] = DIR_VEC[lot.front], r = b.rect;
    const deep = dx !== 0 ? r.x1 - r.x0 : r.y1 - r.y0;
    if (yard <= 0 || deep - yard < 8) continue;
    // The back is the side away from the front: move it in by `yard`.
    if (dx > 0) r.x0 += yard; else if (dx < 0) r.x1 -= yard;
    else if (dy > 0) r.y0 += yard; else r.y1 -= yard;
    const L = lot.rect;
    clear(lot.id, dx > 0 ? { ...L, x1: r.x0 } : dx < 0 ? { ...L, x0: r.x1 } : dy > 0 ? { ...L, y1: r.y0 } : { ...L, y0: r.y1 });
  }
}
