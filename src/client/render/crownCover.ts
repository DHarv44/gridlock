// Which of a broadleaf's wood (art/trees.py) is out past its leaf crown: in leaf, those branch tips
// would poke out of the canopy as bare sticks, so the wood's shader (twigCards.ts) hides them while
// the crown's full, and they show again as it thins (fall into winter, and early spring). A point is
// in the crown if the crown's there in every direction from it (six rays: the crown is lobes that
// overlap, so counting crossings won't do); under the canopy (the crown overhead: the trunk, the
// limbs) it always shows. Worked out once per model as it's planted (a few hundred triangles each).
import * as THREE from 'three';

/** Up first: under the canopy is enough. */
const DIRS = [[0, 1, 0], [1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(([x, y, z]) => new THREE.Vector3(x, y, z));

/** The crown's triangles (model space). */
function triangles(g: THREE.BufferGeometry): THREE.Vector3[][] {
  const pos = g.getAttribute('position'), idx = g.index, n = idx ? idx.count : pos.count, out: THREE.Vector3[][] = [];
  const at = (i: number) => new THREE.Vector3().fromBufferAttribute(pos, idx ? idx.getX(i) : i);
  for (let i = 0; i + 2 < n; i += 3) out.push([at(i), at(i + 1), at(i + 2)]);
  return out;
}

/** Per vertex of `wood`: 1 where it's out of the crown (`crown`: the leaves, model space), 0 in it. */
export function outOfCrown(wood: THREE.BufferGeometry, crown: THREE.BufferGeometry): Float32Array {
  const tris = triangles(crown);
  crown.computeBoundingBox();
  const box = crown.boundingBox!, mid = (box.min.y + box.max.y) / 2;
  const ray = new THREE.Ray(), hit = new THREE.Vector3(), p = new THREE.Vector3();
  const hits = (d: THREE.Vector3) => { ray.set(p, d); return tris.some(([a, b, c]) => ray.intersectTriangle(a, b, c, false, hit)); };
  // Covered: in the crown, or under the lower half of it.
  const covered = (): boolean => {
    if (!hits(DIRS[0])) return false;
    return p.y < mid || DIRS.slice(1).every(hits);
  };
  const pos = wood.getAttribute('position'), out = new Float32Array(pos.count), seen = new Map<string, number>();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    const key = `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`;
    let o = seen.get(key);
    if (o === undefined) { o = covered() ? 0 : 1; seen.set(key, o); }
    out[i] = o;
  }
  return out;
}
