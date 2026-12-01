import { heavyImpound, impoundAt } from '../../../shared/world/impound';
import { VEHICLES } from '../../../shared/packs';
import { hitchOffset } from '../../../shared/sim/physics';
import { pairedCurbWidth, parkingFootprint, parkedLength } from './parkingFootprint';
import { BAY_DEPTH, BAY_WIDTH } from '../../../shared/world/parkingLayout';
import { CURB_BAY_LENGTH, PARK_W } from '../../../shared/world/cityTypes';
import { SpatialHash } from '../spatial';
import { restrictedCurb } from '../../../shared/world/driveway';
// A curb manoeuvre needs space for the whole vehicle between its lane and the curb.
import { obbVsObb, type Obb } from '../../../shared/sim/dynamic';
import type { VehicleSpec } from '../../../shared/packs/types';
import { angleDiff } from '../../../shared/math';
import type { Vehicle } from '../entities';
import type { World } from '../world';
import { curbSpots } from '../../../shared/world/city';
import type { ParkSpot, Segment } from '../../../shared/world/cityTypes';
import type { Destination } from './commute';

const curbByStreet = new WeakMap<Segment, ParkSpot[]>();
type Pose = { x: number; y: number; angle: number };

export function vehicleBoxes(spec: VehicleSpec, pose: Pose, trailerAngle = pose.angle): Obb[] {
  const boxes = [{...pose,hl:spec.length/2,hw:spec.width/2}];
  if (spec.trailer) {
    const hl=spec.trailer.length/2, hitch=hitchOffset(spec);
    boxes.push({x:pose.x-hitch*Math.cos(pose.angle)-hl*Math.cos(trailerAngle),
      y:pose.y-hitch*Math.sin(pose.angle)-hl*Math.sin(trailerAngle),
      angle:trailerAngle,hl,hw:spec.trailer.width/2});
  }
  return boxes;
}

const parkingByCity = new WeakMap<World['city'], SpatialHash<{ id: number }>>();

function parkingIndex(w: World) {
  let index = parkingByCity.get(w.city);
  if (!index) {
    index = new SpatialHash();
    w.city.parking.forEach((spot, id) => index!.insert({ id }, spot.x, spot.y));
    for (const bay of heavyImpound(w.city)?.longBays ?? []) index.insert({id:bay.spaces[0]},bay.pose.x,bay.pose.y);
    parkingByCity.set(w.city, index);
  }
  return index;
}

/** Try nearby spaces closest first. If none qualifies, retain the citywide
 *  fallback and resolve equal distances in the original map order. */
export function nearestParking(w: World, x: number, y: number, accepts: (spot: ParkSpot, id: number) => boolean) {
  const radius = 64, radius2 = radius * radius;
  const near: { id: number; distance: number }[] = [];
  const spots = w.city.parking;
  parkingIndex(w).query(x, y, radius, ({ id }) => {
    const spot = spots[id];
    const distance = (spot.x - x) ** 2 + (spot.y - y) ** 2;
    if (distance <= radius2) near.push({ id, distance });
  });
  near.sort((a, b) => a.distance - b.distance || a.id - b.id);
  for (const { id } of near) if (accepts(spots[id], id)) return id;

  let best = Infinity, found = -1;
  for (let id = 0; id < spots.length; id++) {
    const spot = spots[id];
    const distance = (spot.x - x) ** 2 + (spot.y - y) ** 2;
    if (distance > radius2 && distance < best && accepts(spot, id)) {
      found = id;
      best = distance;
    }
  }
  return found;
}

// A manually parked car has no assigned slot. Test its oriented footprint
// against nearby marked spaces, including cars backed into a bay.
export function legallyParked(w: World, car: Vehicle): boolean {
  const { x, y } = car.body;
  const record = w.registry.get(car);
  if (record?.slot?.startsWith('fixed:') && Math.hypot(x - record.parked.x, y - record.parked.y) < 0.5) return true;
  return occupiedParking(w, car) !== undefined;
}

export function occupiedParking(w: World, car: Pick<Vehicle, 'spec' | 'vin' | 'trailer'> & { body: Pose }) {
  const { x, y } = car.body;
  let found: ReturnType<typeof parkingFootprint>;
  parkingIndex(w).query(x, y, parkedLength(car.spec) + CURB_BAY_LENGTH, ({ id }) => {
    if (found) return;
    const placement = parkingFootprint(w,car.spec,id);
    if (!placement) return;
    for (const i of placement.spaces) {
      const claim = i === undefined ? undefined : w.registry.atSlot('parking:' + i);
      if (claim && claim.vin !== car.vin) return;
    }
    const count = placement.spaces.length;
    const spot = w.city.parking[id];
    const curb = spot.lot === undefined;
    const offset = (parkedLength(car.spec)-car.spec.length)/2;
    const cx = placement.x-offset*Math.cos(placement.angle), cy = placement.y-offset*Math.sin(placement.angle);
    const c = Math.cos(spot.angle), s = Math.sin(spot.angle);
    const longBay = impoundAt(w.city,spot.lot)?.longBays.find(b => b.spaces[0] === id);
    const depth = longBay?.width ?? (curb ? CURB_BAY_LENGTH*count : BAY_DEPTH);
    const width = longBay?.length ?? (curb ? (count>1 ? pairedCurbWidth : PARK_W) : BAY_WIDTH*count);
    for (const box of vehicleBoxes(car.spec,car.body,car.trailer)) {
      const dx=box.x-cx, dy=box.y-cy, yaw=box.angle-spot.angle;
      const cos=Math.abs(Math.cos(yaw)), sin=Math.abs(Math.sin(yaw));
      if (Math.abs(dx*c+dy*s)+cos*box.hl+sin*box.hw > depth/2+0.05 ||
          Math.abs(dy*c-dx*s)+sin*box.hl+cos*box.hw > width/2+0.05) return;
      if (curb && restrictedCurb(w.map,box.x,box.y,2*(cos*box.hl+sin*box.hw))) return;
    }
    found = placement;
  });
  return found;
}

function clearParkingBoxes(w: World, spec: VehicleSpec, pose: Pose, trailerAngle: number,
    others: Iterable<Vehicle>, self?: { vin: string }, loader?: { vin: string }): Obb[] | undefined {
  const boxes=vehicleBoxes(spec,pose,trailerAngle);
  for (const box of boxes) {
    box.hl += 0.35; box.hw += 0.15;
    if (w.statics.resolveObb({...box},box.hl,box.hw)) return;
  }
  for (const other of others) {
    if (other.vin === self?.vin || other.vin === loader?.vin || other.body.alt > 2) continue;
    for (const at of [other.body, other.parkingTarget]) {
      if (!at || Math.abs(at.x-pose.x)+Math.abs(at.y-pose.y) > (parkedLength(spec)+parkedLength(other.spec)+4)*1.5) continue;
      const obstacles = vehicleBoxes(other.spec, at, at === other.body ? other.trailer : at.angle);
      if (boxes.some(a => obstacles.some(b => obbVsObb(a,b)))) return;
    }
  }
  return boxes;
}

export function parkingFits(w: World, spec: VehicleSpec, pose: Pose, self?: { vin: string }, loader?: { vin: string }, includeUnloaded = false, trailerAngle = pose.angle): boolean {
  const boxes = clearParkingBoxes(w, spec, pose, trailerAngle, w.vehicles.values(), self, loader);
  if (!boxes) return false;
  // A garage request can arrive before nearby parked vehicles stream into the room.
  if (includeUnloaded) {
    for (const r of w.registry.registrations()) {
      if (r.stored || r.vin === self?.vin || r.vin === loader?.vin || w.registry.liveVehicle(r.vin)) continue;
      const other = VEHICLES.find(v => v.id === r.model);
      if (!other || Math.hypot(r.at.x - pose.x, r.at.y - pose.y) > parkedLength(spec) + parkedLength(other) + 2) continue;
      const obstacles = vehicleBoxes(other, { ...r.at, angle: r.angle });
      if (boxes.some(a => obstacles.some(b => obbVsObb(a, b)))) return false;
    }
  }
  return true;
}

// Most drivers straighten their wheels. A few keep a small amount of their approach angle.
export function parkedAngle(vin: string, incoming: number, bay: number): number {
  const relaxed = parseInt(vin.slice(0, 8), 16) % 8 === 0;
  return bay + (relaxed ? Math.max(-0.05, Math.min(0.05, angleDiff(bay, incoming))) : 0);
}

function clearParkingApproach(w: World, v: Vehicle, pose: Pose): boolean {
  const b = v.body, dx = pose.x - b.x, dy = pose.y - b.y;
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy)));
  const heading = Math.atan2(dy, dx);
  // Every sample is on this segment. Discard distant bodies and reservations once per approach.
  const nearby: Vehicle[] = [];
  const pathLength = Math.abs(dx) + Math.abs(dy);
  const length = parkedLength(v.spec);
  for (const other of w.vehicles.values()) {
    if (other === v || other.body.alt > 2) continue;
    const reach = pathLength + (length + parkedLength(other.spec) + 4) * 1.5;
    const target = other.parkingTarget;
    if (Math.abs(other.body.x - b.x) + Math.abs(other.body.y - b.y) <= reach ||
        (target && Math.abs(target.x - b.x) + Math.abs(target.y - b.y) <= reach)) nearby.push(other);
  }
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const angle = i === steps ? pose.angle : b.angle + angleDiff(b.angle, heading) * Math.min(1, 3 * t);
    if (!clearParkingBoxes(w, v.spec, { x: b.x + dx * t, y: b.y + dy * t, angle }, angle, nearby, v)) return false;
  }
  return true;
}

export function chooseCurb(w: World, v: Vehicle, goal: Destination) {
  const b = v.body;
  const current = v.parkingTarget;
  if (current?.lot === goal.lot && clearParkingApproach(w, v, current)) return current;
  const { seg } = w.map.nearestSegment(b.x, b.y);
  if (!seg.parking) return;
  let spots = curbByStreet.get(seg);
  if (!spots) {
    spots = curbSpots([seg], w.city.nodes);
    curbByStreet.set(seg, spots);
  }
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const candidates = spots.filter(spot => {
    const dx = spot.x - b.x, dy = spot.y - b.y;
    const ahead = dx * c + dy * s;
    return ahead > 4 && ahead < 22 && Math.abs(angleDiff(b.angle, spot.angle)) < 0.7;
  });
  const distance = (p: Pose) => Math.hypot(p.x - goal.pullOver.x, p.y - goal.pullOver.y);
  for (const spot of candidates.sort((a, b) => distance(a) - distance(b))) {
    const i = w.registry.parkingIndex(spot.x, spot.y);
    if (restrictedCurb(w.map, spot.x, spot.y, v.spec.length)) continue;
    const pose = i === undefined ? undefined : w.registry.availableParking(v.spec,i,v.vin);
    if (pose && clearParkingApproach(w,v,pose)) return {...pose,lot:goal.lot};
  }
}
