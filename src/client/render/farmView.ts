// The farms' buildings (world/farms.ts) drawn with Artist 3's models (art/rural.py: the farmhouse,
// the barn with its loft and roof, the silo, grain bin and machine shed), each at the middle of its
// footprint facing the road. Instanced like the industrial kit (render/industrialKit.ts Kit).
import type * as THREE from 'three';
import type { Rect } from '../../shared/math';
import type { Farm } from '../../shared/world/farms';
import { Kit } from './industrialKit';
import { ruralModel } from './models';

/** A building drawn as more than one model (the barn's walk-in pieces). */
const PIECES: Record<string, string[]> = { barn_country: ['barn_country', 'barn_country_loft', 'barn_country_roof'] };

/** Draws every farm's buildings that have a model; returns their footprints (their placeholder
 *  boxes aren't drawn), none if the models aren't loaded. */
export function farmView(scene: THREE.Scene, farms: Farm[]): Set<Rect> {
  const drawn = new Set<Rect>();
  const kit = new Kit(ruralModel);
  if (!kit.has('farmhouse_country')) return drawn;
  for (const f of farms) for (const b of f.buildings) {
    const ids = PIECES[b.id] ?? [b.id];
    if (!ids.every((id) => kit.has(id))) continue;
    const x = (b.rect.x0 + b.rect.x1) / 2, y = (b.rect.y0 + b.rect.y1) / 2;
    for (const id of ids) kit.add(id, x, y, b.angle);
    drawn.add(b.rect);
  }
  kit.build(scene);
  return drawn;
}
