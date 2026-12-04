// The shapes a ped's pieces take (street audit P2; art/people.py): the head, torso, limbs, hands,
// shoes and hair are Blender forms that fill a unit box, stretched by pedDress.ts box() to each
// piece's own box, so every size, colour and pose stays the wardrobe's. Until the forms load (or
// if they don't), the pieces are plain boxes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { peopleForm } from './models';

export type Form = 'head' | 'chest' | 'waist' | 'hips' | 'limb' | 'neck' | 'hand' | 'shoe' | 'soft';

const unit = new Map<Form, THREE.BufferGeometry | null>();

/** The form as a unit-box geometry with the attributes a box piece has (position, normal, uv), or
 *  null if it isn't loaded. */
export function formGeometry(f: Form): THREE.BufferGeometry | null {
  const known = unit.get(f);
  if (known !== undefined) return known;
  const m = peopleForm(f);
  if (!m) return null; // not loaded yet: ask again next time
  let g: THREE.BufferGeometry | null = null;
  if (m.parts.length) {
    const parts = m.parts.map((p) => (p.geometry.index ? p.geometry.toNonIndexed() : p.geometry.clone()));
    g = parts.length > 1 ? mergeGeometries(parts) : parts[0];
    if (g) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  }
  unit.set(f, g);
  return g;
}
