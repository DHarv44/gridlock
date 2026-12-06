// Blender props drawn many times over (art/park.py: park furniture, the zoo's railings and dressing):
// each model part one instanced batch, drawn by its material's role. `water` glossy and a little
// see-through, `glass` see-through, `lamp` a lamp head that glows at night (render/lampLight.ts),
// `leaf` tinted a green like the trees and faded round you; anything else in its own color.
import * as THREE from 'three';
import { Batch } from './instancing';
import { lampHeadMaterial } from './lampLight';
import type { Model } from './models';
import { playerFade } from './playerFade';
import { withFlowers, withSnow } from './seasonLook';

const water = new THREE.MeshPhongMaterial({ color: '#ffffff', shininess: 60, specular: '#5f7a86', transparent: true, opacity: 0.88 });
const glass = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.18, depthWrite: false });
const plain = withSnow(new THREE.MeshLambertMaterial({ color: '#ffffff' }));
/** For what's kept clear of snow (a rink's ice, swept). */
const bare = new THREE.MeshLambertMaterial({ color: '#ffffff' });
const leaf = playerFade.wrap(withSnow(new THREE.MeshLambertMaterial({ color: '#ffffff' })));
const flowers = withFlowers(new THREE.MeshLambertMaterial({ color: '#ffffff' }));
/** The paints (art/materials.py) of a planter's soil and of the flowers in it. */
const SOIL = 'pk_soil', FLOWER = 'pk_flower_';

interface PartBatch { batch: Batch; color: string; leaf: boolean }

export class PropBatches {
  private kinds = new Map<string, PartBatch[] | null>();

  /** `snowless`: none of it takes snow in winter (a rink's swept ice). */
  constructor(private lookup: (id: string) => Model | undefined, private snowless = false) {}

  private of(id: string): PartBatch[] | null {
    let k = this.kinds.get(id);
    if (k !== undefined) return k;
    const m = this.lookup(id);
    // Flowers growing in soil (a planter's: art/park.py) follow the seasons; the same paints on a
    // stand's toys don't.
    const planted = !!m?.parts.some((p) => p.material === SOIL);
    k = m ? m.parts.map((p) => {
      const see = p.role === 'water' || p.role === 'glass', bloom = planted && p.material.startsWith(FLOWER);
      const mat = p.role === 'water' ? water : p.role === 'glass' ? glass : p.role === 'lamp' ? lampHeadMaterial : p.role === 'leaf' ? leaf : bloom ? flowers : this.snowless ? bare : plain;
      return { batch: new Batch(p.geometry, mat, { cast: !see && !bloom, receive: p.role !== 'leaf' }), color: `#${p.color.getHexString()}`, leaf: p.role === 'leaf' };
    }) : null;
    this.kinds.set(id, k);
    return k;
  }

  /** Whether the model's loaded (else the caller draws its stand-in). */
  has(id: string): boolean { return !!this.of(id); }

  /** One of model `id` at ground point (x, y) (world meters), `z` up, facing `angle` (rad, world
   *  x/y: the model's +X turned that way), scaled (sx along, sy up, sz across). `tint`: its leaves. */
  add(id: string, x: number, y: number, angle: number, sx = 1, sy = 1, sz = 1, z = 0, tint = '#4b7a3a'): boolean {
    const k = this.of(id);
    if (!k) return false;
    for (const p of k) p.batch.add(x, z, y, sx, sy, sz, p.leaf ? tint : p.color, -angle);
    return true;
  }

  build(scene: THREE.Object3D): void {
    for (const k of this.kinds.values()) for (const p of k ?? []) p.batch.build(scene);
  }
}
