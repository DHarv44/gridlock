// How someone kept at a spot passes the time there (packs PostPose; server snapshot PF.dance / PF.sit),
// posed on the ped's limbs each frame by animatePed (render/pedMesh.ts).
import type { PedView } from './pedMesh';

/** Dancing on the spot (at a pole): hips rolling side to side, a slow turn one way and back, the
 *  arms up over the head and swaying down in turn, a knee dipping with the beat. */
export function dancing(v: PedView, dt: number): void {
  v.phase += dt * 3.2;
  const t = v.phase, beat = Math.sin(t), half = Math.sin(t / 2);
  v.body.rotation.y = 0.9 * Math.sin(t / 4);
  v.body.rotation.z = 0.16 * beat;
  v.body.position.y = -0.06 * Math.abs(beat);
  v.legL.rotation.z = 0.25 * Math.max(0, beat); v.legR.rotation.z = -0.25 * Math.max(0, -beat);
  // One arm up on the pole, the other rolling down and up again.
  v.armL.rotation.set(-0.2, 0, 2.6 + 0.3 * half); v.foreL.rotation.z = 0.4;
  v.armR.rotation.set(0.2, 0, 1.4 + 1.1 * Math.max(0, half)); v.foreR.rotation.z = 0.8 - 0.5 * half;
}

/** Sat down (on a seat or stool): lowered, thighs out in front, hands on the knees. */
export function sitting(v: PedView): void {
  v.body.position.y = -0.42;
  v.legL.rotation.z = v.legR.rotation.z = 1.45;
  v.armL.rotation.z = v.armR.rotation.z = 0.55;
  v.foreL.rotation.z = v.foreR.rotation.z = 0.5;
}
