// Houses drawn as models instead of boxes: a zone whose lots list `models` (ZoneSpec.lot.models;
// Bayhaven's trailer parks and Artist 3's trailer homes, art/trailers.py). Each house gets the
// widest of them that fits its width (a little wider squeezed in), one picked by the building,
// centered on its footprint with its front (+X) to the lane and stretched to its depth.
// A home like any other: snow on its roof (seasonLook.ts), opening over you (playerFade.ts), picked
// by a click as its lot (buildingPicking.ts), hidden with its walk-in for the cutaway (hideable.ts),
// and lights on behind some of its windows at night (lampLight.ts).
import * as THREE from 'three';
import { ZONES } from '../../shared/packs';
import type { Building, Lot } from '../../shared/world/cityTypes';
import { Batch, lambert } from './instancing';
import { lampHeadMaterial } from './lampLight';
import { ruralModel, type Model } from './models';
import { playerFade } from './playerFade';
import { withSnow } from './seasonLook';

/** A model this much wider than the house still goes in, squeezed to the house's width (m): a
 *  double-wide (8.2) on a 7.4 m plot. */
const SQUEEZE = 0.8;
/** The way each lot side faces (Dir: N, E, S, W), as a world angle. */
const FACING = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
/** This share of homes has its lights on at night. */
const LIT = 0.6;

/** A model's parts, as colors and batches (glass twice: dark, and lit at night), and its footprint:
 *  its length along +X (the lane end out) and its width. */
export interface Eave { a: THREE.Vector3; b: THREE.Vector3 }

/** The two long drip edges of the actual trailer roof (art/trailers.py), in model space.
 * Other parts using its paint, such as a porch or AC cover, have much shorter edges. */
function roofEdges(model: Model, length: number): Eave[] {
  const sides: (Eave | undefined)[] = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const part of model.parts) {
    if (!/^ru_tr_(roof|rust|shingle|brown)$/.test(part.material)) continue;
    const g = part.geometry, pos = g.attributes.position, count = g.index?.count ?? pos.count;
    for (let i = 0; i < count; i++) {
      const j = i % 3 === 2 ? i - 2 : i + 1;
      a.fromBufferAttribute(pos, g.index ? g.index.getX(i) : i);
      b.fromBufferAttribute(pos, g.index ? g.index.getX(j) : j);
      if (Math.abs(a.x - b.x) < length / 2 || Math.abs(a.y - b.y) > 0.01 || Math.abs(a.z - b.z) > 0.01) continue;
      const side = a.z > 0 ? 1 : 0, old = sides[side];
      const width = Math.abs(a.z), prev = old ? Math.abs(old.a.z) : 0;
      if (!old || width > prev + 0.01 || (Math.abs(width - prev) < 0.01 && a.y > old.a.y)) {
        sides[side] = { a: a.clone(), b: b.clone() };
      }
    }
  }
  return sides.filter((edge): edge is Eave => !!edge);
}

interface Kind { id: string; eaves: Eave[]; long: number; wide: number; parts: { color: string; batch: Batch; lit?: Batch }[] }

const hash = (n: number) => ((n * 2654435761) >>> 0) / 2 ** 32;

export class HouseModels {
  constructor(private eaves: Map<number, Eave[]>) {}
  private kinds = new Map<string, Kind | null>();
  private shell = playerFade.wrap(withSnow(lambert()));
  private glass = playerFade.wrap(lambert());

  /** Draws the house as a model if its zone has one that fits; false: draw the box as usual. */
  draw(b: Building, lot: Lot | undefined, bi: number, base: number, owner: number): boolean {
    const ids = lot && b.kind === 'house' && !b.obb && lot.front >= 0 ? ZONES[lot.zone]?.lot.models : undefined;
    if (!ids?.length || !lot) return false;
    const r = b.rect, across = lot.front % 2 === 0;
    const width = across ? r.x1 - r.x0 : r.y1 - r.y0, depth = across ? r.y1 - r.y0 : r.x1 - r.x0;
    const fits = ids.map((id) => this.kind(id)).filter((k): k is Kind => !!k && k.wide <= width + SQUEEZE);
    if (!fits.length) return false;
    const widest = Math.max(...fits.map((k) => k.wide));
    const pick = fits.filter((k) => k.wide === widest);
    const k = pick[Math.floor(hash(bi) * pick.length)];
    const lit = hash(bi + 7919) < LIT, x = (r.x0 + r.x1) / 2, y = (r.y0 + r.y1) / 2, rot = -FACING[lot.front];
    const along = Math.min(1, width / k.wide), out = depth / k.long;
    const transform = new THREE.Matrix4().makeRotationY(rot).scale(new THREE.Vector3(out, 1, along)).setPosition(x, base, y);
    this.eaves.set(bi, k.eaves.map(({ a, b }) => ({ a: a.clone().applyMatrix4(transform), b: b.clone().applyMatrix4(transform) })));
    for (const p of k.parts) {
      const batch = lit && p.lit ? p.lit : p.batch;
      batch.owner = owner;
      batch.lot = b.lot;
      batch.add(x, base, y, out, 1, along, p.color, rot);
    }
    return true;
  }

  build(scene: THREE.Scene): void {
    for (const k of this.kinds.values()) for (const p of k?.parts ?? []) { p.batch.build(scene); p.lit?.build(scene); }
  }

  private kind(id: string): Kind | null {
    let k = this.kinds.get(id);
    if (k !== undefined) return k;
    const m = ruralModel(id);
    if (m?.parts.length) {
      const box = new THREE.Box3(), part = new THREE.Box3();
      for (const p of m.parts) {
        p.geometry.computeBoundingBox();
        box.union(part.copy(p.geometry.boundingBox!));
      }
      // Blender's X is three's X; its Y (across) is three's Z.
      const long = box.max.x - box.min.x;
      k = { id, long, eaves: roofEdges(m, long), wide: box.max.z - box.min.z, parts: m.parts.map((p) => {
        const glass = /glass/.test(p.material);
        return {
          color: `#${p.color.getHexString(THREE.SRGBColorSpace)}`,
          batch: new Batch(p.geometry, glass ? this.glass : this.shell),
          ...(glass ? { lit: new Batch(p.geometry, lampHeadMaterial) } : {}),
        };
      }) };
    } else k = null;
    this.kinds.set(id, k);
    return k;
  }
}
