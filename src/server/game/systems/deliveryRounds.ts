// A depot's vans on their rounds (ServiceSpec.rounds): each round calls at a few homes in one part of
// town. At each, the van pulls up at the kerb, the courier walks the parcel to the door, stands
// there a moment and walks back, and the van goes on; after the last it heads back to the depot.
// StationFleet deploys and recalls the vans; this plans a round and runs a stop.
import { SERVICES } from '../../../shared/packs';
import { DIR_VEC, type City, type Lot } from '../../../shared/world/cityTypes';
import { setTask } from '../ai/tasks';
import type { Ped, Vehicle } from '../entities';
import { unseatPed } from '../factory';
import type { Unit } from '../serviceRoster';
import type { World } from '../world';

type Point = { x: number; y: number };
const homesOf = new WeakMap<City, Lot[]>();

/** Front doors: houses (and their yards) facing a street. */
export function homes(city: City): Lot[] {
  let list = homesOf.get(city);
  if (!list) {
    list = city.lots.filter((l) => l.building && l.front >= 0 && l.service === undefined && (l.use === 'yard' || l.building.kind === 'house'));
    homesOf.set(city, list);
  }
  return list;
}

/** The middle of the house's street side, just outside the wall. */
export function doorstep(lot: Lot): Point {
  const b = lot.building!.rect, [dx, dy] = DIR_VEC[lot.front as number];
  return {
    x: (dx > 0 ? b.x1 : dx < 0 ? b.x0 : (b.x0 + b.x1) / 2) + dx * 0.9,
    y: (dy > 0 ? b.y1 : dy < 0 ? b.y0 : (b.y0 + b.y1) / 2) + dy * 0.9,
  };
}

/** A fresh round for a van: `stops` homes near one another, from a random one onward, each next
 *  the nearest not just next door. `kerb(door)`: where the van pulls up for it. */
export function planRound(w: World, u: Unit, kerb: (door: Point) => Point | undefined): void {
  const spec = SERVICES[w.city.services.find((p) => p.lot === u.lot)!.spec].rounds!;
  const all = homes(w.city);
  u.beat = []; u.doors = []; u.waypoint = 0; delete u.stopUntil;
  if (!all.length) return;
  let at = doorstep(w.rng.pick(all));
  const used = new Set<Point>();
  for (let n = 0; n < spec.stops; n++) {
    const kerbside = kerb(at);
    if (kerbside) { u.beat.push(kerbside); u.doors.push(at); }
    used.add(at);
    let next: Point | undefined, best = Infinity;
    for (const lot of all) {
      const d = doorstep(lot), far = Math.hypot(d.x - at.x, d.y - at.y);
      if (far > 40 && far < best && ![...used].some((p) => Math.hypot(p.x - d.x, p.y - d.y) < 40)) { best = far; next = d; }
    }
    if (!next) break;
    at = next;
  }
}

/** A van at its current stop: pulls up, sends the courier to the door, waits. True while the stop
 *  has the van (the fleet leaves it be); false when it's driving (or the courier's walking back). */
export function runStop(w: World, u: Unit, v: Vehicle, courier: Ped): boolean {
  const kerb = u.beat[u.waypoint], door = u.doors?.[u.waypoint];
  if (!kerb || !door) return false;
  const spec = SERVICES[w.city.services.find((p) => p.lot === u.lot)!.spec].rounds!;
  const hold = () => { v.waitingForCrew = true; v.ctl.throttle = v.ctl.steer = 0; v.ctl.handbrake = true; delete v.serviceGoal; return true; };
  if (u.stopUntil !== undefined) {
    if (w.time < u.stopUntil && courier.vehicle !== v.id) return hold();
    // Delivered: back to the van (the fleet sends the crew back) and on to the next.
    delete u.stopUntil;
    u.waypoint++;
    return false;
  }
  if (courier.vehicle !== v.id || v.seats[0] !== courier.id) return false;
  if (Math.hypot(v.body.x - kerb.x, v.body.y - kerb.y) > 9 || Math.hypot(v.body.vx, v.body.vy) > 1) return false;
  unseatPed(w, courier, true);
  courier.ai!.post = { x: door.x, y: door.y, angle: Math.atan2(door.y - courier.body.y, door.x - courier.body.x), doing: 'Making a delivery' };
  setTask(courier, 'stand');
  u.stopUntil = w.time + spec.dwell;
  return hold();
}
