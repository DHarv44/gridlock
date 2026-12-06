// A kid down beside (or across) a parent's body, kicking and screaming (server kids/kidMinds.ts,
// PF.grief): face down on the ground toward them, legs kicking in turn, fists beating the ground,
// head shaking. Blocky and big, so it reads from the top-down view.
import type { PedView } from './pedMesh';

/** Kicks and blows a second (each side), and how far they go. */
const KICK = 8, BEAT = 6.5;

/** `t`: seconds into it (it never settles). */
export function grieving(v: PedView, t: number): void {
  // Face down, the way they face (toward the body): tipped flat forward, as the fallen are.
  v.body.rotation.set(0, 0, -Math.PI / 2);
  v.body.position.set(0, 0.3, 0);
  // Legs kicking up behind (backward is up, lying face down), the knees bending as each comes up.
  const kl = Math.max(0, Math.sin(t * KICK)), kr = Math.max(0, Math.sin(t * KICK + Math.PI));
  v.legL.rotation.set(0.12, 0, -0.25 - 0.75 * kl); v.legR.rotation.set(-0.12, 0, -0.25 - 0.75 * kr);
  v.shinL.rotation.set(0, 0, -0.3 - 1.3 * kl); v.shinR.rotation.set(0, 0, -0.3 - 1.3 * kr);
  // Arms out past the head, fists coming down on the ground in turn.
  const bl = Math.max(0, Math.sin(t * BEAT + 0.6)), br = Math.max(0, Math.sin(t * BEAT + 0.6 + Math.PI));
  v.armL.rotation.set(-0.35, 0, 2.5 + 0.45 * bl); v.armR.rotation.set(0.35, 0, 2.5 + 0.45 * br);
  v.foreL.rotation.set(0, 0, 0.2 + 0.9 * bl); v.foreR.rotation.set(0, 0, 0.2 + 0.9 * br);
  // The whole body heaves with the sobs, and the head shakes.
  v.body.position.y += 0.03 * Math.abs(Math.sin(t * 3.1));
  if (v.head) v.head.rotation.set(0, 0.45 * Math.sin(t * 5.3), 0);
}
