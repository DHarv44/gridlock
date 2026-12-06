// The city's trees as Blender models (art/trees.py; street audit T1): a maple, a plane, a columnar
// tree and a pine, picked per tree, turned and sized by its crown, each a green of its own. Under the
// canopy you see the branches; from above, a lumpy crown. Leaf normals are bent up a little so a
// crown's underside takes the sky's light instead of going black. cityMeshes.ts falls back to its
// lobed crowns when the models aren't there.
import * as THREE from 'three';
import type { Rng } from '../../shared/rng';
import type { City } from '../../shared/world/cityTypes';
import { Batch, lambert } from './instancing';
import { treeModels } from './models';
import { playerFade } from './playerFade';
import { deciduousLeaves, leafDepth, withLeaves, withSnow } from './seasonLook';
import { groundUnder } from '../../shared/world/terrain';

const GREENS = ['#3f6b35', '#4b7a3a', '#365e30', '#5a8a42', '#2f5530', '#6b8f3a'];
const BARKS = ['#5a4030', '#4e3a2c', '#665044'];
/** How often each species comes up, in the order trees.py builds them (round, broad, tall, pine). */
const ODDS = [0.34, 0.32, 0.2, 0.14];
/** The models' crowns are about this wide (m radius) at scale 1. */
const MODEL_R = 1.15;
/** The pine, the one evergreen (its index in ODDS). */
const PINE = 3;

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

/** Plants the city's trees from the models; false if they aren't loaded. */
export function modelTrees(scene: THREE.Scene, city: City, rng: Rng): boolean {
  const models = treeModels();
  if (models.length < ODDS.length) return false;
  // The pine keeps its needles; the others' leaves follow the seasons (seasonLook.ts), and in
  // winter their crowns aren't drawn at all, only the branches. Snow settles on all of them.
  const depth = leafDepth();
  const kinds = models.map((m, k) => m.parts.map((p) => {
    const leaf = p.role === 'leaf', evergreen = k === PINE;
    const geo = leaf ? liftUnder(p.geometry.clone()) : p.geometry;
    const mat = leaf ? playerFade.wrap(evergreen ? withSnow(lambert()) : withLeaves(lambert())) : withSnow(lambert());
    if (leaf && !evergreen) deciduousLeaves.push(mat);
    return { leaf, batch: new Batch(geo, mat, { cast: true, receive: !leaf }), depth: leaf && !evergreen ? depth : null };
  }));
  for (const t of city.trees) {
    let u = rng.next(), k = 0;
    while (k < ODDS.length - 1 && u > ODDS[k]) { u -= ODDS[k]; k++; }
    const s = (t.r / MODEL_R) * rng.range(0.9, 1.1), z = groundUnder(t.x, t.y, 0.4), rot = rng.next() * Math.PI * 2;
    const green = rng.pick(GREENS), bark = rng.pick(BARKS);
    for (const p of kinds[k]) p.batch.add(t.x, z, t.y, s, s * rng.range(0.95, 1.05), s, p.leaf ? green : bark, rot);
  }
  for (const parts of kinds) for (const p of parts) for (const m of p.batch.build(scene)) if (p.depth) m.customDepthMaterial = p.depth;
  return true;
}
