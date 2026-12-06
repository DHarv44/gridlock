// A vehicle's windows (render/glassTint.ts tints them pane by pane): the same glass whoever's
// inside, so a parked car and the same car with a driver look alike but for the people seen through
// it (render/seated.ts). Near you, each pane wears its own tint and the coarse cabin shows behind it
// (render/cabinView.ts); farther off, a plain tint over the lot (the cabin isn't drawn out there); from
// the driver's seat (first person), the same panes, fainter, with the road ahead untinted.
import * as THREE from 'three';
import type { VehicleView } from './vehicleMesh';

/** Within this (m) a vehicle's panes and its coarse cabin are drawn; beyond, the plain tint. */
export const CABIN_NEAR = 45;

// Outside, the glass writes depth: the far side's windows, seen through the near ones, are drawn under
// them, not over (one mesh, its triangles in no particular order).
const near = new THREE.MeshStandardMaterial({
  color: '#ffffff', vertexColors: true, metalness: 0.45, roughness: 0.05, transparent: true,
  depthWrite: true, envMapIntensity: 1,
});
const far = new THREE.MeshStandardMaterial({
  color: '#0b0f12', metalness: 0.45, roughness: 0.05, transparent: true, opacity: 0.66,
  depthWrite: true, envMapIntensity: 1,
});
/** From the seat: the panes at 40% (the windshield's light tint all but gone, the strip still there). */
const inside = new THREE.MeshStandardMaterial({
  color: '#ffffff', vertexColors: true, metalness: 0.1, roughness: 0.04, transparent: true, opacity: 0.4,
  side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.6,
});

/** Each frame: `seat` while you're looking out of its windows; `close`, within CABIN_NEAR of you. */
export function cabinGlass(v: VehicleView, seat: boolean, close: boolean): void {
  const g = v.cab.glass;
  if (!g) return;
  g.material = seat ? inside : close ? near : far;
  // Drawn after the cabin it looks out of (or the people behind it).
  g.renderOrder = 3;
}
