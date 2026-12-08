// Upper body translation matches the shared gun/hitbox drop; knees absorb it instead of scaling
// the character. A normalized gameplay pose, independent of cosmetic body type.
import { stanceDrop } from '../../shared/sim/combatStance';
import type { PedView } from './pedMesh';

export function crouchPose(v: PedView, crouched: boolean, speed: number): void {
  if (!crouched) return; // animatePed resets the body and joints every frame.
  v.body.position.y -= stanceDrop(true);
  const step = Math.sin(v.phase) * Math.min(1, speed) * 0.12;
  v.legL.rotation.z = 1.12 + step;
  v.legR.rotation.z = 1.12 - step;
  v.shinL.rotation.z = -2.12 - step;
  v.shinR.rotation.z = -2.12 + step;
}
