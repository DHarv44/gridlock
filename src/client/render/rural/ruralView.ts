// The country's buildings, generated (the user, 2026-12-06: buildings are made like the city's, from
// the ground they stand on, looking like Artist 3's models). A farm's buildings are city buildings
// (world/farms.ts) that name their generator (`gen`); each is laid out from its footprint by the
// generators in this folder, seeded by its farm, so no two farmyards match. One mesh per look per
// farm, except a building you can walk into: it has its own, hidden while you're inside (the
// walk-in cutaway, hideable.ts). The Blender models (render/farmView.ts) are kept behind the dev
// flag `?ruralModels`.
import type * as THREE from 'three';
import { Rng } from '../../../shared/rng';
import type { City } from '../../../shared/world/cityTypes';
import type { FarmBuilding } from '../../../shared/world/farms';
import { farmView } from '../farmView';
import { barn } from './barn';
import { farmhouse } from './farmhouse';
import { grainBin, machineShed, silo } from './farmYard';
import { type Shapes, ShapeBatch, shapeMaterials } from './shapes';

/** The dev flag that draws the Blender models instead. */
export const ruralModels = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).has('ruralModels');

/** The generators, by a building's `gen`: L along the road, D deep (the whole footprint), h tall,
 *  `porch` m of D in front of the walls. */
const MAKERS: Record<string, (L: number, D: number, h: number, porch: number, rng: Rng) => Shapes> = {
  farmhouse: (L, D, _h, porch, rng) => farmhouse(L, D, porch, rng),
  barn: (L, D, _h, _p, rng) => barn(L, D, rng),
  silo: (L, D, h, _p, rng) => silo(L, D, h, rng),
  bin: (L, D, h, _p, rng) => grainBin(L, D, h, rng),
  shed: (L, D, h, _p, rng) => machineShed(L, D, h, rng),
};

/** Its size along the road and deep, from its footprint and the way it faces; and the porch's
 *  depth, the footprint in front of its Building's walls. */
function frame(b: FarmBuilding): { L: number; D: number; porch: number } {
  const across = Math.abs(Math.cos(b.angle)) > Math.abs(Math.sin(b.angle));
  const size = (r: { x0: number; x1: number; y0: number; y1: number }) => (across ? [r.y1 - r.y0, r.x1 - r.x0] : [r.x1 - r.x0, r.y1 - r.y0]);
  const [L, D] = size(b.rect), [, Db] = size(b.building.rect);
  return { L, D, porch: D - Db };
}

/** Draws the farms' buildings, generated (or the models, with `?ruralModels`). `open`: the buildings
 *  with a walk-in ground floor (by index). */
export function ruralView(scene: THREE.Scene, city: City, open: ReadonlySet<number>): void {
  const farms = city.farms ?? [];
  if (ruralModels()) { farmView(scene, farms); return; }
  const index = new Map(city.buildings.map((b, i) => [b, i]));
  const mats = shapeMaterials();
  for (const f of farms) {
    const yard = new ShapeBatch();
    f.buildings.forEach((b, i) => {
      const make = b.building.gen ? MAKERS[b.building.gen] : undefined;
      if (!make) return;
      // One Rng per building, from its farm: the same farm looks the same on every load.
      const rng = new Rng(Math.imul(f.lot + 1, 0x9e3779b1) ^ (i * 0x85ebca6b));
      const { L, D, porch } = frame(b), bi = index.get(b.building) ?? -1;
      const own = open.has(bi) ? new ShapeBatch() : yard;
      make(L, D, b.h, porch, rng).place(own.b, (b.rect.x0 + b.rect.x1) / 2, (b.rect.y0 + b.rect.y1) / 2, 0, b.angle);
      if (own !== yard) own.build(scene, mats, bi, f.lot);
    });
    yard.build(scene, mats, -1, f.lot);
  }
}
