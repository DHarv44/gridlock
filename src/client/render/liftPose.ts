// Helping a knocked-over robot back up (client game/righting.ts says how far through it they are):
// laid over the ped's pose for the frame (after animatePed, render/pedMesh.ts). Down into a crouch,
// leaning in, both hands out low to get hold of it; heaving, the arms come up and the back straightens
// as it rises; then up again. Whatever they hold is put away meanwhile.
import type { PedView } from './pedMesh';

/** How far they lean in, crouched (rad; the heave straightens some of it), and drop at the hips (m). */
const LEAN = 0.55, STRAIGHTEN = 0.25, DROP = 0.5;
/** The hands: reaching out low (rad forward of hanging), raised this much more as it comes up. */
const LOW = 0.8, RAISE = 0.35;

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** Whose weapon is put away while they help (shown again after). */
const stowed = new WeakSet<PedView>();

export function lifting(v: PedView, p: { crouch: number; reach: number; heave: number }): void {
  const c = p.crouch, lean = -(LEAN - STRAIGHTEN * p.heave) * c;
  if (v.gun.visible) { v.gun.visible = false; stowed.add(v); }
  v.body.rotation.set(0, 0, lean);
  v.body.position.y -= DROP * c;
  // Thighs forward and knees bent: a squat, under the lean (a limb's world angle is its own plus the body's).
  v.legL.rotation.set(0, 0, 1.45 * c); v.legR.rotation.set(0, 0, 1.45 * c);
  v.shinL.rotation.set(0, 0, -1.65 * c); v.shinR.rotation.set(0, 0, -1.65 * c);
  // Both hands out in front and a little in, low on it, then lifting.
  const arm = LOW + RAISE * p.heave - lean;
  v.armL.rotation.set(lerp(v.armL.rotation.x, 0.12, p.reach), 0, lerp(v.armL.rotation.z, arm, p.reach));
  v.armR.rotation.set(lerp(v.armR.rotation.x, -0.12, p.reach), 0, lerp(v.armR.rotation.z, arm, p.reach));
  v.foreL.rotation.set(0, 0, lerp(v.foreL.rotation.z, 0.3, p.reach));
  v.foreR.rotation.set(0, 0, lerp(v.foreR.rotation.z, 0.3, p.reach));
}

/** Not helping (any more): their weapon back in hand. */
export function liftDone(v: PedView): void {
  if (!stowed.has(v)) return;
  stowed.delete(v);
  v.gun.visible = true;
}
