// A truck's back doors shot open (VF.doors, server systems/cargoDoors.ts): two door leaves hinged at
// the back corners of its box, swinging out to stand off its tail, and the dark of the empty box
// behind them. Made the first time they're open; a closed truck has nothing extra.
import * as THREE from 'three';
import type { VehicleSpec } from '../../shared/packs/types';
import type { VehicleView } from './vehicleMesh';

const doorMat = new THREE.MeshLambertMaterial({ color: '#9aa0a6' });
const darkMat = new THREE.MeshLambertMaterial({ color: '#141414' });
/** How far round the leaves swing (rad: past square), and how fast (rad/s). */
const OPEN = 1.75, SWING = 2.4;
/** The box's floor and roof, as shares of the vehicle's height (vehicleModels.ts boxTruck). */
const FLOOR = 0.18, ROOF = 1;

interface Doors { leaves: THREE.Group[]; swing: number }
const made = new WeakMap<VehicleView, Doors>();

function makeDoors(v: VehicleView, spec: VehicleSpec): Doors {
  const L = spec.length, W = spec.width, h0 = spec.height * FLOOR, h1 = spec.height * ROOF, tall = h1 - h0;
  const leaves = [-1, 1].map((side) => {
    // Hinged on the box's back corner; the leaf runs across the back toward the middle when shut.
    const hinge = new THREE.Group();
    hinge.position.set(-L / 2 - 0.02, h0 + tall / 2, (side * W) / 2);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.05, tall * 0.98, W / 2 - 0.02), doorMat);
    leaf.position.z = (-side * (W / 2 - 0.02)) / 2;
    hinge.add(leaf);
    hinge.userData.side = side;
    v.root.add(hinge);
    return hinge;
  });
  const hole = new THREE.Mesh(new THREE.BoxGeometry(0.02, tall * 0.9, W * 0.9), darkMat);
  hole.position.set(-L / 2 - 0.005, h0 + tall / 2, 0);
  v.root.add(hole);
  return { leaves, swing: 0 };
}

/** Shows `v`'s back doors open (eased round on their hinges) if `open`. */
export function showCargoDoors(v: VehicleView, spec: VehicleSpec, open: boolean, dt: number): void {
  let d = made.get(v);
  if (!open && !d) return;
  if (!d) { d = makeDoors(v, spec); made.set(v, d); }
  d.swing = open ? Math.min(OPEN, d.swing + SWING * dt) : 0;
  for (const g of d.leaves) g.rotation.y = g.userData.side * d.swing;
}
