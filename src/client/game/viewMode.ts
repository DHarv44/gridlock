// The views out of the top-down camera, stepped through with \ (or L3 on a controller): first
// person, out of your own eyes; then a chase view, from behind you (or your vehicle); then back to
// the top-down view. On foot in either, the mouse (or the right stick) turns you and W/A/S/D walk the
// way you look (game/input.ts, steering.ts); in a vehicle you sit at the driver's eyes and turn your
// head (game/carEye.ts). Where the camera goes is render/seatView.ts.
import type { VehicleSpec } from '../../shared/packs';
import type { OwnState } from '../render/worldView';
import type { SeatSpot } from '../render/seatView';
import type { Input } from './input';
import { eyePoint, HeadLook, HeadSway, restPitch } from './carEye';

export type ViewMode = 'top' | 'first' | 'chase';

export const nextView = (m: ViewMode): ViewMode => (m === 'top' ? 'first' : m === 'first' ? 'chase' : 'top');

/** Standing eye height (m). */
const EYE_FOOT = 1.65;
/** The chase view: on foot, this far behind your shoulders; in a vehicle, this far behind and
 *  this far over its middle, looking this far down (rad). */
const CHASE_FOOT = 3.2, CHASE_FOOT_H = 1.75;
const CHASE_CAR = 7, CHASE_CAR_H = 1.6, CHASE_CAR_TILT = 0.24;

const head = new HeadLook(), sway = new HeadSway();

/** Looking out of a vehicle's seat: your head's turn from its heading (rad), where a drive-by goes
 *  (game/steering.ts); null in any other view. */
export const seatLook = (): number | null => head.looking;

/** Where the camera goes in a view: `at` where you are drawn (upstairs: over your building), `floor`
 *  the ground or floor under you, `room` the walk-in room you're in (its ceiling goes back on),
 *  `riding` the vehicle you're in, `seat` yours in it (0: the driver's). */
export function viewSpot(mode: ViewMode, own: OwnState, at: { x: number; y: number }, floor: number, input: Input, room?: SeatSpot['room'], riding?: VehicleSpec, seat = 0): SeatSpot | null {
  const chase = mode === 'chase';
  if (mode === 'top' || chase || !own.vid) { head.off(); sway.off(); }
  if (mode === 'top') return null;
  const base = { x: at.x, y: at.y, floor, ...(room && !own.vid ? { room } : {}) };
  if (own.vid) {
    if (chase) return { ...base, angle: own.angle, eye: CHASE_CAR_H, back: CHASE_CAR, pitch: CHASE_CAR_TILT, smooth: true };
    const e = riding ? eyePoint(riding, seat) : { x: 0.12, y: 0, z: 1.3 };
    const look = head.step(input, riding ? restPitch(riding) : 0);
    // Your head goes with the car's pull: out of a turn, forward when it brakes.
    const s = riding ? sway.step(riding, own.angle, own.vx, own.vy) : sway;
    return { ...base, angle: own.angle, eye: e.z, fwd: e.x + s.fwd, side: e.y + s.side, turn: look.yaw, pitch: look.pitch + s.pitch };
  }
  return { ...base, angle: input.fpYaw, pitch: input.fpPitch, ...(chase ? { eye: CHASE_FOOT_H, back: CHASE_FOOT } : { eye: EYE_FOOT, clear: !room }) };
}
