// Things built once that never move (buildings, street furniture, shop signs, gas stations): their
// matrices are worked out once, and three's per-frame matrix walk (scene.updateMatrixWorld) skips them
// from then on. What changes about them later is their visibility or their instances' matrices, never
// their own transforms. Perf review: the walk over thousands of static objects cost about a millisecond
// a frame.
import type * as THREE from 'three';

/** Fixes the matrices of `objs` and everything under them, and takes them out of the per-frame walk. */
export function freeze(objs: Iterable<THREE.Object3D>): void {
  for (const o of objs) {
    o.updateMatrixWorld(true);
    o.traverse((c) => { c.matrixAutoUpdate = false; });
    o.matrixWorldAutoUpdate = false;
  }
}

/** Runs `make`, then freezes whatever it added to `scene`. */
export function frozen<T>(scene: THREE.Object3D, make: () => T): T {
  const before = new Set(scene.children);
  const out = make();
  freeze(scene.children.filter((c) => !before.has(c)));
  return out;
}
