// The country's buildings, generated (the user, 2026-12-06: buildings are made like the city's, from
// the ground they stand on, looking like Artist 3's models). Each farm's buildings are laid out from
// their footprints by the generators in this folder, seeded by the farm, so no two farmyards match;
// one mesh per look per farm (render/rural/shapes.ts). The Blender models (render/farmView.ts) are
// kept behind the dev flag `?ruralModels`.
import type * as THREE from 'three';
import type { Rect } from '../../../shared/math';
import { Rng } from '../../../shared/rng';
import type { Farm, FarmBuilding } from '../../../shared/world/farms';
import { farmView } from '../farmView';
import { barn } from './barn';
import { farmhouse } from './farmhouse';
import { grainBin, machineShed, silo } from './farmYard';
import { type Shapes, ShapeBatch, shapeMaterials } from './shapes';

/** The dev flag that draws the Blender models instead. */
export const ruralModels = (): boolean => typeof location !== 'undefined' && new URLSearchParams(location.search).has('ruralModels');

/** A farm building's generator by its pack id (FarmBuildingSpec): L along the road, D deep, h tall. */
const MAKERS: Record<string, (L: number, D: number, h: number, rng: Rng) => Shapes> = {
  farmhouse_country: (L, D, _h, rng) => farmhouse(L, D, rng),
  barn_country: (L, D, _h, rng) => barn(L, D, rng),
  silo: (L, D, h, rng) => silo(L, D, h, rng),
  grain_bin: (L, D, h, rng) => grainBin(L, D, h, rng),
  machine_shed: (L, D, h, rng) => machineShed(L, D, h, rng),
};

/** Its size along the road and deep, from its footprint and the way it faces. */
function frame(b: FarmBuilding): { L: number; D: number } {
  const w = b.rect.x1 - b.rect.x0, d = b.rect.y1 - b.rect.y0;
  return Math.abs(Math.cos(b.angle)) > Math.abs(Math.sin(b.angle)) ? { L: d, D: w } : { L: w, D: d };
}

/** Draws the farms' buildings, generated (or the models, with `?ruralModels`); returns the
 *  footprints drawn, whose placeholder boxes aren't. */
export function ruralView(scene: THREE.Scene, farms: Farm[]): Set<Rect> {
  if (ruralModels()) return farmView(scene, farms);
  const drawn = new Set<Rect>();
  const mats = shapeMaterials();
  for (const f of farms) {
    const batch = new ShapeBatch();
    f.buildings.forEach((b, i) => {
      const make = MAKERS[b.id];
      if (!make) return;
      // One Rng per building, from its farm: the same farm looks the same on every load.
      const rng = new Rng(Math.imul(f.lot + 1, 0x9e3779b1) ^ (i * 0x85ebca6b));
      const { L, D } = frame(b);
      make(L, D, b.h, rng).place(batch.b, (b.rect.x0 + b.rect.x1) / 2, (b.rect.y0 + b.rect.y1) / 2, 0, b.angle);
      drawn.add(b.rect);
    });
    batch.build(scene, mats);
  }
  return drawn;
}
