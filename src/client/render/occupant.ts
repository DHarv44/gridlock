// Someone at the wheel of the cars round you, seen at eye level: a dark head and shoulders in the
// driver's seat, made out through tinted glass, so traffic up close isn't driven by nobody. Only in
// a first-person or chase view, only near you, only in cars with a driver (VF.driven); from above,
// and further off, the glass stays the dark mirror it always was (render/cabinGlass.ts).
import * as THREE from 'three';
import type { VehicleSpec } from '../../shared/packs';
import type { VehicleView } from './vehicleMesh';
import { eyePoint } from '../game/carEye';

/** Within this far (m) of you. */
export const OCCUPANT_NEAR = 30;

const skin = new THREE.MeshLambertMaterial({ color: '#2a2522' });
const cloth = new THREE.MeshLambertMaterial({ color: '#17181a' });
/** Head (a little tall for its width), neck, and the shoulders and chest down to the seat. */
const HEAD = new THREE.SphereGeometry(0.095, 10, 8).scale(0.92, 1.12, 0.84);
const NECK = new THREE.CylinderGeometry(0.05, 0.055, 0.1, 8);
const TORSO = new THREE.CylinderGeometry(0.2, 0.16, 0.5, 10).scale(0.55, 1, 1);

const views = new WeakMap<VehicleView, THREE.Group>();

/** Each frame: the driver drawn (`on`) or not, in `spec`'s driver's seat. */
export function showOccupant(v: VehicleView, spec: VehicleSpec, on: boolean): void {
  let g = views.get(v);
  if (!on) { if (g) g.visible = false; return; }
  if (!g) {
    // Model space: x forward, y up, z to the driver's right. The head's middle a touch over the eyes.
    const e = eyePoint(spec);
    g = new THREE.Group();
    const head = new THREE.Mesh(HEAD, skin), neck = new THREE.Mesh(NECK, skin), torso = new THREE.Mesh(TORSO, cloth);
    head.position.set(e.x - 0.03, e.z + 0.03, e.y);
    neck.position.set(e.x - 0.05, e.z - 0.12, e.y);
    torso.position.set(e.x - 0.1, e.z - 0.42, e.y);
    torso.rotation.z = 0.12;
    g.add(head, neck, torso);
    v.root.add(g);
    views.set(v, g);
  }
  g.visible = true;
}
