// Houses drawn as models instead of boxes: a zone whose lots list `models` (ZoneSpec.lot.models;
// Bayhaven's trailer parks and Artist 3's trailer homes, art/trailers.py). Each house gets the
// widest of them that fits its width (a little wider squeezed in), one picked by the building,
// centered on its footprint with its front (+X) to the lane and stretched to its depth.
import * as THREE from 'three';
import { ZONES } from '../../shared/packs';
import type { Building, Lot } from '../../shared/world/cityTypes';
import { Kit } from './industrialKit';
import { ruralModel } from './models';

/** A model this much wider than the house still goes in, squeezed to the house's width (m): a
 *  double-wide (8.2) on a 7.4 m plot. */
const SQUEEZE = 0.8;
/** The way each lot side faces (Dir: N, E, S, W), as a world angle. */
const FACING = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];

/** A model's footprint: its length along +X (the lane end out) and its width. */
interface Size { id: string; long: number; wide: number }

export class HouseModels {
  private kit = new Kit(ruralModel);
  private sizes = new Map<string, Size | null>();

  /** Draws the house as a model if its zone has one that fits; false: draw the box as usual. */
  draw(b: Building, lot: Lot | undefined, bi: number, base: number, owner: number): boolean {
    const ids = lot && b.kind === 'house' && !b.obb && lot.front >= 0 ? ZONES[lot.zone]?.lot.models : undefined;
    if (!ids?.length || !lot) return false;
    const r = b.rect, across = lot.front % 2 === 0;
    const width = across ? r.x1 - r.x0 : r.y1 - r.y0, depth = across ? r.y1 - r.y0 : r.x1 - r.x0;
    const fits = ids.map((id) => this.size(id)).filter((s): s is Size => !!s && s.wide <= width + SQUEEZE);
    if (!fits.length) return false;
    const widest = Math.max(...fits.map((s) => s.wide));
    const pick = fits.filter((s) => s.wide === widest);
    const s = pick[((bi * 2654435761) >>> 0) % pick.length];
    this.kit.owner = owner;
    this.kit.add(s.id, (r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2, FACING[lot.front], Math.min(1, width / s.wide), 1, base, depth / s.long);
    this.kit.owner = -1;
    return true;
  }

  build(scene: THREE.Scene): void { this.kit.build(scene); }

  private size(id: string): Size | null {
    let s = this.sizes.get(id);
    if (s !== undefined) return s;
    const m = ruralModel(id);
    if (m?.parts.length) {
      const box = new THREE.Box3(), part = new THREE.Box3();
      for (const p of m.parts) {
        p.geometry.computeBoundingBox();
        box.union(part.copy(p.geometry.boundingBox!));
      }
      // Blender's X is three's X; its Y (across) is three's Z.
      s = { id, long: box.max.x - box.min.x, wide: box.max.z - box.min.z };
    } else s = null;
    this.sizes.set(id, s);
    return s;
  }
}
