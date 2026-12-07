import * as THREE from 'three';

/** Switch distances measured from the nearest edge of the batch, with a band to prevent flicker. */
const FULL_DETAIL = 60, SILHOUETTE = 140, SWITCH_BAND = 8;

/** All levels share the full model's instance buffer, including building cutaways. */
export function instancedLevels(near: THREE.InstancedMesh, geometry: THREE.BufferGeometry, silhouette?: THREE.BufferGeometry): THREE.LOD {
  const lod = new THREE.LOD(), bounds = near.boundingSphere!;
  lod.position.copy(bounds.center);
  near.position.copy(bounds.center).negate();
  lod.addLevel(near);

  function level(geo: THREE.BufferGeometry, from: number): void {
    const mesh = new THREE.InstancedMesh(geo, near.material, 0);
    mesh.count = near.count;
    mesh.instanceMatrix = near.instanceMatrix;
    mesh.castShadow = near.castShadow;
    mesh.receiveShadow = near.receiveShadow;
    mesh.computeBoundingSphere();
    mesh.position.copy(near.position);
    const distance = bounds.radius + from + SWITCH_BAND;
    lod.addLevel(mesh, distance, SWITCH_BAND / distance);
    mesh.visible = false;
  }
  level(geometry, FULL_DETAIL);
  if (silhouette) level(silhouette, SILHOUETTE);
  return lod;
}
