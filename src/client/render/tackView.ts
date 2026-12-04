// A horse's tack as it's sent (the vehicle row's tack code, shared/tack.ts): each worn piece's
// part shown, its leather or cloth in its colour; the rest hidden. Only redone when the code changes.
import type * as THREE from 'three';
import { tackShown } from '../../shared/tack';
import type { VehicleView } from './vehicleMesh';

export function showTack(v: VehicleView, code: number | undefined): void {
  if (!v.tackParts) return;
  const c = code ?? 0;
  if (v.tackCode === c) return;
  v.tackCode = c;
  for (const m of v.tackParts.values()) m.visible = false;
  for (const t of tackShown(c)) {
    if (!t.spec.part) continue;
    const tinted = v.tackParts.get('tack_' + t.spec.part), fixed = v.tackParts.get('tack_' + t.spec.part + '_fix');
    if (tinted) { (tinted.material as THREE.MeshLambertMaterial).color.set(t.hex); tinted.visible = true; }
    if (fixed) fixed.visible = true;
  }
}

/** Its tinted pieces' own materials, let go with the vehicle. */
export function dropTack(v: VehicleView): void {
  for (const [tag, m] of v.tackParts ?? []) if (!tag.endsWith('_fix')) (m.material as THREE.Material).dispose();
}
