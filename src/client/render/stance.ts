// A tuned car's stance (shared/garage.ts stanceOf): its body raised on a lift kit or dropped on
// lowered springs, and a lift kit's bigger wheels. Placeholder looks till the garage's own models land.
import type * as THREE from 'three';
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
