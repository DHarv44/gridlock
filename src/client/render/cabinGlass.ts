// The windows of the vehicle you're sitting in, seen from the driver's seat (first person): tinted
// glass you see the street through, with a little of the sky reflected in it. A vehicle with people
// in it (render/seated.ts) has tinted glass they're seen through, from outside and above; an empty
// one keeps the dark mirror glass, so empty cabins never show.
import * as THREE from 'three';
import { shinyMat, type VehicleView } from './vehicleMesh';

const insideGlass = new THREE.MeshStandardMaterial({
  color: '#3a4650', metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.16,
  side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.6,
});

/** A vehicle's glass with people in it, seen from outside (render/seated.ts): a tint that still
 *  shines, the people inside seen through it. */
const streetGlass = new THREE.MeshStandardMaterial({
  color: '#0b0f12', metalness: 0.45, roughness: 0.05, transparent: true, opacity: 0.55,
  depthWrite: false, envMapIntensity: 1,
});

/** Each frame, after the vehicle's materials are settled (dents, cutaway): `inside` while you're
 *  looking out of its windows; `near`, seen from outside with someone sitting in it. */
export function cabinGlass(v: VehicleView, inside: boolean, near = false): void {
  const g = v.cab.glass;
  if (!g) return;
  // Outside, the glass wears whatever the chrome does (dented, cut away), else the plain mirror.
  g.material = inside ? insideGlass : near ? streetGlass : (v.cab.shiny?.material as THREE.Material | undefined) ?? v.dents?.shiny ?? shinyMat;
  // Drawn after the cabin it looks out of (or the driver behind it).
  g.renderOrder = inside || near ? 3 : 0;
}
