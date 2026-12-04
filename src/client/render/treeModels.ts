// The city's trees as Blender models (art/trees.py; street audit T1): maples, plane trees, columnar
// trees, pines, oaks, elms, clump birches, small flowering trees and spruces, picked per tree by their
// odds, turned and sized by its crown, each colored from its own species' greens and barks. Under the
// canopy you see the branches; from above, a lumpy crown. Leaf normals are bent up a little so a
// crown's underside takes the sky's light instead of going black. cityMeshes.ts falls back to its
// lobed crowns when the models aren't there.
import * as THREE from 'three';
import type { Rng } from '../../shared/rng';
import type { City } from '../../shared/world/cityTypes';
import { Batch, lambert } from './instancing';
import { treeModel } from './models';
import { playerFade } from './playerFade';
import { groundUnder } from '../../shared/world/terrain';

const BROWN = ['#5a4030', '#4e3a2c', '#665044'];
/** Each species (its model id in trees.glb), how often it comes up, and the colors (sRGB) its leaves
 *  and bark are tinted. Conifers run darker and bluer than the broadleaves, birches paler. */
const SPECIES: { id: string; odds: number; greens: string[]; barks: string[] }[] = [
  { id: 'tree_round', odds: 0.17, greens: ['#4b7a3a', '#5a8a42', '#3f6b35', '#6b8f3a'], barks: BROWN },
  { id: 'tree_broad', odds: 0.15, greens: ['#4b7a3a', '#5a8a42', '#56803c', '#6b8f3a'], barks: ['#7a7262', '#6e6858', '#837a66'] },
  { id: 'tree_tall', odds: 0.1, greens: ['#365e30', '#3f6b35', '#2f5530'], barks: BROWN },
  { id: 'tree_oak', odds: 0.14, greens: ['#3f6b35', '#365e30', '#4a6e32', '#556f2e'], barks: ['#4e443a', '#575047', '#4a3e34'] },
  { id: 'tree_elm', odds: 0.14, greens: ['#4b7a3a', '#5a8a42', '#3f6b35', '#47733a'], barks: BROWN },
  { id: 'tree_birch', odds: 0.08, greens: ['#6b8f3a', '#7a9a44', '#5f8a3c'], barks: ['#d9d4c7', '#cfc9bb', '#e2ddd0'] },
  { id: 'tree_ornamental', odds: 0.06, greens: ['#d996ab', '#ecd0d6', '#6b3444', '#c27b92', '#5a8a42'], barks: ['#4a3a32', '#3e3029'] },
  { id: 'tree_pine', odds: 0.07, greens: ['#2f5530', '#2c4f34', '#35583a'], barks: BROWN },
  { id: 'tree_spruce', odds: 0.09, greens: ['#2a4a33', '#2e5238', '#26432f'], barks: ['#4e3a2c', '#45352a'] },
];
/** The models' crowns are about this wide (m radius) at scale 1. */
const MODEL_R = 1.15;

/** Lifts normals that face down: the canopy's underside lit by the sky, not black. */
function liftUnder(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.getAttribute('normal') as THREE.BufferAttribute, v = new THREE.Vector3();
  for (let i = 0; i < n.count; i++) {
    v.fromBufferAttribute(n, i);
    if (v.y < 0) v.y = -v.y * 0.3 + 0.05;
    v.normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

/** Plants the city's trees from the models (the species trees.glb has); false if it has none. */
export function modelTrees(scene: THREE.Scene, city: City, rng: Rng): boolean {
  const kinds = SPECIES.flatMap((sp) => {
    const m = treeModel(sp.id);
    return m ? [{ sp, parts: m.parts.map((p) => {
      const leaf = p.role === 'leaf';
      const geo = leaf ? liftUnder(p.geometry.clone()) : p.geometry;
      return { leaf, batch: new Batch(geo, leaf ? playerFade.wrap(lambert()) : lambert(), { cast: true, receive: !leaf }) };
    }) }] : [];
  });
  if (!kinds.length) return false;
  const total = kinds.reduce((a, k) => a + k.sp.odds, 0);
  for (const t of city.trees) {
    let u = rng.next() * total, k = 0;
    while (k < kinds.length - 1 && u > kinds[k].sp.odds) { u -= kinds[k].sp.odds; k++; }
    const { sp, parts } = kinds[k];
    const s = (t.r / MODEL_R) * rng.range(0.9, 1.1), z = groundUnder(t.x, t.y, 0.4), rot = rng.next() * Math.PI * 2;
    const green = rng.pick(sp.greens), bark = rng.pick(sp.barks);
    for (const p of parts) p.batch.add(t.x, z, t.y, s, s * rng.range(0.95, 1.05), s, p.leaf ? green : bark, rot);
  }
  for (const { parts } of kinds) for (const p of parts) p.batch.build(scene);
  return true;
}
