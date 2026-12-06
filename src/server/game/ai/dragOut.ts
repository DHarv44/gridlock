// Pulling a player out of their car (GTA2): a cop at the door of a stopped car, arresting them or out
// to kill, and anyone else who's after them (a driver they rammed, a crew they crossed) gets the door
// open and drags them out onto the road, then cuffs or beats them there. A bus, a train, a boat, an
// aircraft or armor can't be got into: those they wait out (or shoot at).
import type { VehicleSpec } from '../../../shared/packs/types';
import { flies, floats, onRails } from '../../../shared/sim/kinds';
import { isArmored } from '../../../shared/garage';
import type { Ped, Vehicle } from '../entities';
import { unseatPed } from '../factory';
import type { World } from '../world';

/** How long it takes to get a door open and pull someone out. */
const DRAG_OUT_S = 0.9;
/** Slower than this a car's stopped enough to get at its door (m/s). */
const STOPPED = 1.5;

const canDragOut = (s: VehicleSpec) => !s.armored && !flies(s) && !floats(s) && !onRails(s) && !s.trailer && s.movement === 'wheels';

/** The car player t sits in that someone could pull them out of, if any (not one armored at the
 *  garage either: its doors are locked steel). */
export function draggable(w: World, t: Ped): Vehicle | undefined {
  const v = t.player && t.vehicle ? w.vehicles.get(t.vehicle) : undefined;
  return v && !v.feeder && canDragOut(v.spec) && !isArmored(v.spec, v.mods) ? v : undefined;
}

/** How near a car's middle you have to be to reach its door. */
export const doorReach = (v: Vehicle): number => v.spec.width / 2 + 1.6;

export const stopped = (v: Vehicle): boolean => Math.hypot(v.body.vx, v.body.vy) < STOPPED;

/** p, at the door of the stopped car v, works it open (call every tick there; reset ai.workT when
 *  they leave it). True once t is out, floored on the road beside it. */
export function dragOut(w: World, p: Ped, t: Ped, v: Vehicle, dt: number): boolean {
  if ((p.ai!.workT += dt) < DRAG_OUT_S) return false;
  p.ai!.workT = 0;
  unseatPed(w, t, true);
  if (v.seats[0] === 0) { v.ctl.throttle = 0; v.ctl.steer = 0; }
  t.down = Math.max(t.down, 1.2);
  return true;
}
