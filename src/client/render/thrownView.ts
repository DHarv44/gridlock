// A thrown thing in flight (render/worldView.ts projectile): the weapon's own little box model (a
// grenade's olive body and spoon, a molotov's bottle and rag: packs weaponModels), drawn a bit over
// life size so it reads from the top-down camera, tumbling end over end through the air and lying
// on its side once it's down.
import * as THREE from 'three';
import type { WeaponSpec } from '../../shared/packs';
import { gunWithParts } from './gunBuild';

/** Bigger than life, so a fist-sized thing shows from 40 m up. */
const SCALE = 2.2;
/** End over end (rad/s). */
const TUMBLE = 11;

/** The model for a thrown weapon, or null for one with none (it's drawn as a ball). */
export function thrownModel(spec: WeaponSpec): THREE.Object3D | null {
  if (spec.kind !== 'thrown' || !spec.model?.length) return null;
  const tumble = new THREE.Group();
  const m = gunWithParts(spec);
  m.scale.setScalar(SCALE);
  tumble.add(m);
  const root = new THREE.Group();
  root.add(tumble);
  return root;
}

/** Turns it for where it is: tumbling through the air (each its own way, by `id`), on its side at rest. */
export function poseThrown(o: THREE.Object3D, alt: number, time: number, id: number): void {
  const tumble = o.children[0];
  if (!tumble) return;
  if (alt > 0.05) tumble.rotation.set(time * TUMBLE + id, 0, (id % 7) * 0.4);
  else tumble.rotation.set(Math.PI / 2, 0, (id % 7) * 0.9);
}
