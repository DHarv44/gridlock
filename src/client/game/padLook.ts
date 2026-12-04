// Looking round with a controller's right stick in first person and the chase view, the way
// shooters do it (the mouse turns your head itself: game/input.ts):
// - every drawn frame, on the frame's own time (not the 30 Hz sim tick, which turned the view in
//   visible steps);
// - a response curve on how far the stick's pushed (its magnitude, so the direction you push is
//   kept exactly and diagonals don't bend toward the axes): fine aim near the middle, quick turns
//   further out;
// - held hard over sideways, the turn speeds up after a moment, to come round fast;
// - slower while Aim is held, for precision;
// - looking up and down slower than turning, as eyes and necks go.
// The stick's own deadzone (radial, rescaled) is game/gamepad.ts's.
import * as THREE from 'three';

/** Turn and tilt at full push (rad/s), before the boost. */
const YAW_RATE = 2.4, PITCH_RATE = 1.45;
/** The response curve's power: push p (0..1) turns at p^CURVE of full. */
const CURVE = 2.2;
/** Hard over sideways (past OUTER, mostly across): the turn gains up to BOOST rad/s, starting
 *  after BOOST_AFTER s and fully on BOOST_RAMP s later. */
const OUTER = 0.92, ACROSS = 0.75, BOOST = 2.2, BOOST_AFTER = 0.15, BOOST_RAMP = 0.3;
/** Aim held: this share of the speed. */
const AIM_SLOW = 0.5;

export class PadLook {
  private held = 0;

  /** The head's turn (rad across, rad down) for this frame, from the right stick (-1..1). */
  step(dt: number, rx: number, ry: number, aiming: boolean): [number, number] {
    const m = Math.min(1, Math.hypot(rx, ry));
    if (m < 1e-4) { this.held = 0; return [0, 0]; }
    const k = m ** CURVE / Math.hypot(rx, ry);
    this.held = m > OUTER && Math.abs(rx) / m > ACROSS ? this.held + dt : 0;
    const boost = BOOST * THREE.MathUtils.smoothstep(this.held, BOOST_AFTER, BOOST_AFTER + BOOST_RAMP);
    const s = aiming ? AIM_SLOW : 1;
    return [rx * k * (YAW_RATE + boost) * s * dt, ry * k * PITCH_RATE * s * dt];
  }
}
