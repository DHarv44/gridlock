// Building surfaces keep their normal render layer. A click can raycast just these meshes,
// including the individual lot behind each instance in a street's shared geometry.
import * as THREE from 'three';

const layer = 1;
const lots = new WeakMap<THREE.Object3D, number | readonly (number | undefined)[]>();

export function markBuilding(root: THREE.Object3D, lot: number | readonly (number | undefined)[]): void {
  root.traverse(object => {
    if (object instanceof THREE.Mesh) {
      object.layers.enable(layer);
      lots.set(object, lot);
    }
  });
}

export function buildingAt(ray: THREE.Raycaster, root: THREE.Object3D): number | undefined {
  const mask = ray.layers.mask;
  ray.layers.set(layer);
  const hits = ray.intersectObject(root);
  ray.layers.mask = mask;
  for (const hit of hits) {
    let object: THREE.Object3D | null = hit.object;
    while (object?.visible) object = object.parent;
    if (object) continue;
    const entry = lots.get(hit.object);
    const lot = typeof entry === 'number' ? entry : entry?.[hit.instanceId ?? -1];
    if (lot !== undefined) return lot;
  }
}
