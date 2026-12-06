import * as THREE from 'three';

/** Keep full detail at least 60 m from the nearest edge of a batch, plus a band to prevent flicker. */
const SNOWMAN_DETAIL = 60, SWITCH_BAND = 8;

/** Both levels use the same instance buffer, including when a building cutaway hides a snowman.
 * Center the LOD on the batch and offset its children so their world-space placements stay put. */
export function snowmanLevels(near: THREE.InstancedMesh, geometry: THREE.BufferGeometry): THREE.LOD {
  const far = new THREE.InstancedMesh(geometry, near.material, 0);
  far.count = near.count;
  far.instanceMatrix = near.instanceMatrix;
  far.castShadow = near.castShadow;
  far.receiveShadow = near.receiveShadow;
  far.computeBoundingSphere();
  const lod = new THREE.LOD(), bounds = near.boundingSphere!;
  lod.position.copy(bounds.center);
  near.position.copy(bounds.center).negate();
  far.position.copy(near.position);
  const distance = bounds.radius + SNOWMAN_DETAIL + SWITCH_BAND;
  lod.addLevel(near);
  lod.addLevel(far, distance, SWITCH_BAND / distance);
  far.visible = false;
  return lod;
}
