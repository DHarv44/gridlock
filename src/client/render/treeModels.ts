// The city's trees as Blender models (art/trees.py; street audit T1): two maples, two planes, a
// columnar tree and a pine, picked per tree, turned and sized by its crown, each a green of its own.
// Under the canopy you see the branches; from above, a lumpy crown; in winter the broadleaves' bare
// wood, limbs to twigs (twigCards.ts), with snow along the tops. Leaf normals are bent up a little so
// a crown's underside takes the sky's light instead of going black. cityMeshes.ts falls back to its
// lobed crowns when the models aren't there.
import * as THREE from 'three';
import type { Rng } from '../../shared/rng';
import type { City } from '../../shared/world/cityTypes';
import { Batch, lambert } from './instancing';
import { treeModel, type Model } from './models';
import { playerFade } from './playerFade';
import { deciduousLeaves, leafDepth, withLeaves, withSnow } from './seasonLook';
import { twigDepth, twigWood, withTwigs } from './twigCards';
import { groundUnder } from '../../shared/world/terrain';

const GREENS = ['#3f6b35', '#4b7a3a', '#365e30', '#5a8a42', '#2f5530', '#6b8f3a'];
const BARKS = ['#5a4030', '#4e3a2c', '#665044'];
/** Each species (its model id in trees.py) and how often it comes up. */
const SPECIES: [string, number][] = [
  ['tree_round', 0.18], ['tree_round_b', 0.16], ['tree_broad', 0.17], ['tree_broad_b', 0.15], ['tree_tall', 0.2], ['tree_pine', 0.14],
];
/** The models' crowns are about this wide (m radius) at scale 1. */
const MODEL_R = 1.15;
/** The one evergreen. */
const PINE = 'tree_pine';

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
  const models = SPECIES.map(([id]) => treeModel(id));
  if (models.some((m) => !m)) return false;
  // The pine keeps its needles; the others' leaves follow the seasons (seasonLook.ts), and in
  // winter their crowns aren't drawn at all, only the wood and its twigs. Snow settles on all of them.
  const depth = leafDepth(), twigShadow = twigDepth();
  const kinds = SPECIES.map(([id], k) => {
    const m = models[k] as Model, evergreen = id === PINE;
    const crown = m.parts.find((p) => p.role === 'leaf');
    return m.parts.map((p) => {
      const leaf = p.role === 'leaf', twigs = !leaf && !evergreen && !!crown;
      if (twigs) crown!.geometry.computeBoundingBox();
      const geo = leaf ? liftUnder(p.geometry.clone()) : twigs ? withTwigs(p.geometry, crown!.geometry.boundingBox!) : p.geometry;
      const mat = leaf ? playerFade.wrap(evergreen ? withSnow(lambert()) : withLeaves(lambert()))
        : twigs ? twigWood(withSnow(lambert(), 0, 0.15)) : withSnow(lambert());
      if (leaf && !evergreen) deciduousLeaves.push(mat);
      return { leaf, batch: new Batch(geo, mat, { cast: true, receive: !leaf }), depth: leaf && !evergreen ? depth : twigs ? twigShadow : null };
    });
  });
  for (const t of city.trees) {
    let u = rng.next(), k = 0;
    while (k < SPECIES.length - 1 && u > SPECIES[k][1]) { u -= SPECIES[k][1]; k++; }
    const s = (t.r / MODEL_R) * rng.range(0.9, 1.1), z = groundUnder(t.x, t.y, 0.4), rot = rng.next() * Math.PI * 2;
    const green = rng.pick(GREENS), bark = rng.pick(BARKS);
    for (const p of kinds[k]) p.batch.add(t.x, z, t.y, s, s * rng.range(0.95, 1.05), s, p.leaf ? green : bark, rot);
  }
  for (const parts of kinds) for (const p of parts) for (const m of p.batch.build(scene)) if (p.depth) m.customDepthMaterial = p.depth;
  return true;
}
