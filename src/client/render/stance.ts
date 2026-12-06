// A tuned car's stance (shared/garage.ts stanceOf): its body raised on a lift kit or dropped on
// lowered springs, a lift kit's taller tires, and the kit itself under it (render/garageLooks.ts:
// axles, shocks and frame rails, built per vehicle for the pack's lift).
import type * as THREE from 'three';
import { lookOf, stanceOf } from '../../shared/garage';
import { liftMesh, liftWheels } from './garageLooks';

/** Taller tires, made once per wheels geometry and size (cars of one model share their wheels). */
const tall = new WeakMap<THREE.BufferGeometry, Map<number, THREE.BufferGeometry>>();
function tallWheels(geo: THREE.BufferGeometry, k: number): THREE.BufferGeometry {
  let by = tall.get(geo);
  if (!by) tall.set(geo, by = new Map());
  let g = by.get(k);
  if (!g) by.set(k, g = liftWheels(geo, k));
  return g;
}

/** Raises or drops everything on the cab but its wheels (and a trailer, which rides on its own),
 *  grows the wheels from the ground up, and fits the lift kit's running gear (vehicle `id`). */
export function showStance(root: THREE.Object3D, look: number, trailer: THREE.Object3D | null, id: string): void {
  if (!look) return;
  const parts = lookOf(look);
  const { ride, wheels } = stanceOf(parts);
  if (!ride && wheels === 1) return;
  for (const c of [...root.children]) {
    if (c === trailer) continue;
    const m = c as THREE.Mesh;
    if (c.userData.wheel) { if (wheels !== 1 && m.geometry.attributes.hub) m.geometry = tallWheels(m.geometry, wheels); }
    else c.position.y += ride;
  }
  const kit = parts.lift?.stance ? liftMesh(id) : null;
  if (kit) root.add(kit);
}
