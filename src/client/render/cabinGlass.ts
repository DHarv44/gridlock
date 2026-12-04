// The windows of the vehicle you're sitting in, seen from the driver's seat (first person): tinted
// glass you see the street through, with a little of the sky reflected in it. Every other vehicle,
// and yours from outside or above, keeps the dark mirror glass, so empty cabins never show.
import * as THREE from 'three';
import { shinyMat, type VehicleView } from './vehicleMesh';

const insideGlass = new THREE.MeshStandardMaterial({
  color: '#3a4650', metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.16,
  side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.6,
});

/** Each frame, after the vehicle's materials are settled (dents, cutaway): `inside` while it's your
 *  own and you're looking out of its windows. */
export function cabinGlass(v: VehicleView, inside: boolean): void {
  const g = v.cab.glass;
  if (!g) return;
  // Outside, the glass wears whatever the chrome does (dented, cut away), else the plain mirror.
  g.material = inside ? insideGlass : (v.cab.shiny?.material as THREE.Material | undefined) ?? v.dents?.shiny ?? shinyMat;
  // Drawn after the cabin it looks out of.
  g.renderOrder = inside ? 3 : 0;
}
