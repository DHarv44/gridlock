// The views out of the top-down camera, stepped through with \ (or L3 on a controller): first
// person, out of your own eyes; then a chase view, from behind you (or your vehicle); then back to
// the top-down view. On foot in either, the mouse (or the right stick) turns you and W/A/S/D walk the
// way you look (game/input.ts, steering.ts); in a vehicle the view faces the way it's going. Where
// the camera goes is render/seatView.ts.
import type { OwnState } from '../render/worldView';
import type { SeatSpot } from '../render/seatView';
import type { Input } from './input';

export type ViewMode = 'top' | 'first' | 'chase';

export const nextView = (m: ViewMode): ViewMode => (m === 'top' ? 'first' : m === 'first' ? 'chase' : 'top');

/** Standing and driving eye heights (m). */
const EYE_FOOT = 1.65, EYE_CAR = 1.3;
/** The chase view: on foot, this far behind your shoulders; in a vehicle, this far behind and
 *  this far over its middle, looking this far down (rad). */
const CHASE_FOOT = 3.2, CHASE_FOOT_H = 1.75;
const CHASE_CAR = 7, CHASE_CAR_H = 1.6, CHASE_CAR_TILT = 0.24;

/** Where the camera goes in a view: `at` where you are drawn (upstairs: over your building), `floor`
 *  the ground or floor under you, `room` the walk-in room you're in (its ceiling goes back on). */
export function viewSpot(mode: ViewMode, own: OwnState, at: { x: number; y: number }, floor: number, input: Input, room?: SeatSpot['room']): SeatSpot | null {
  if (mode === 'top') return null;
  const base = { x: at.x, y: at.y, floor, ...(room && !own.vid ? { room } : {}) };
  const chase = mode === 'chase';
  if (own.vid) {
    return chase
      ? { ...base, angle: own.angle, eye: CHASE_CAR_H, back: CHASE_CAR, pitch: CHASE_CAR_TILT, smooth: true }
      : { ...base, angle: own.angle, eye: EYE_CAR };
  }
  return { ...base, angle: input.fpYaw, pitch: input.fpPitch, ...(chase ? { eye: CHASE_FOOT_H, back: CHASE_FOOT } : { eye: EYE_FOOT }) };
}
