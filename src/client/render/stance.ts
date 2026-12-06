// A tuned car's stance and armor (shared/garage.ts stanceOf, lookOf): its body raised on a lift kit
// or dropped on lowered springs, a lift kit's bigger wheels, and armor's steel plates on the doors
// and nose. Placeholder looks till the garage's own models land.
import * as THREE from 'three';
import { lookOf, stanceOf } from '../../shared/garage';

/** Raises or drops everything on the cab but its wheels (and a trailer, which rides on its own),
 *  and scales the wheels from the ground up. */
export function showStance(root: THREE.Object3D, look: number, trailer: THREE.Object3D | null): void {
  if (!look) return;
  const { ride, wheels } = stanceOf(lookOf(look));
  if (!ride && wheels === 1) return;
  for (const c of root.children) {
    if (c === trailer) continue;
    if (c.userData.wheel) c.scale.setScalar(wheels);
    else c.position.y += ride;
  }
}

const steel = new THREE.MeshStandardMaterial({ color: '#3b3e42', metalness: 0.7, roughness: 0.5 });
const unit = new THREE.BoxGeometry(1, 1, 1);

/** Armor's plates for a body (null: no armor fitted): one over each side's doors, one on the nose. */
export function armorPlates(body: THREE.BufferGeometry, look: number): THREE.Group | null {
  if (!look || !lookOf(look).armor) return null;
  if (!body.boundingBox) body.computeBoundingBox();
  const bb = body.boundingBox!, L = bb.max.x - bb.min.x, H = bb.max.y - bb.min.y, W = bb.max.z - bb.min.z;
  const g = new THREE.Group();
  const plate = (sx: number, sy: number, sz: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(unit, steel);
    m.scale.set(sx, sy, sz); m.position.set(x, y, z);
    m.castShadow = true;
    g.add(m);
  };
  const midX = (bb.max.x + bb.min.x) / 2, y = bb.min.y + H * 0.42;
  for (const side of [-1, 1]) plate(L * 0.36, H * 0.3, 0.05, midX, y, (side > 0 ? bb.max.z : bb.min.z) + side * 0.03);
  plate(0.06, H * 0.26, W * 0.8, bb.max.x + 0.035, bb.min.y + H * 0.36, (bb.max.z + bb.min.z) / 2);
  return g;
}
