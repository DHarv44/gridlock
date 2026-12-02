// An owner collects the tractor, backs up to the original trailer and pulls out
// of the same aisle before resuming their normal driving task.
import { beginFreightExit, reverseFreightExit } from './freightExit';
import { vehicle } from '../../../shared/packs';
import { heavyImpound } from '../../../shared/world/impound';
import type { Vehicle, Ped } from '../entities';
import type { Registration } from '../vehicleRegistry';
import type { World } from '../world';
import { hitch } from '../systems/hitching';
import { driveTo } from './driving';
import { manoeuvre } from './wreckerManoeuvre';
import { offset, type Pose } from './wheelLift';

export function collectionTractor(w: World, trailer: Registration) {
  const as = vehicle(trailer.model).hitchAs;
  if (!as) return;
  const team = vehicle(as).hitch?.team;
  const linked = trailer.recoveryMate && w.registry.find(trailer.recoveryMate);
  if (linked && linked.owner === trailer.owner && linked.model === team) return linked;
  // A trailer dropped independently may have been left by a different cab.
  const tractor = [...w.registry.owned(trailer.owner) ?? []].find(r => r.model === team &&
    !r.recoveryMate && !r.stored && !r.holder && !r.taken && !r.reported && !w.registry.liveVehicle(r.vin)?.seats[0]);
  if (tractor) {
    tractor.recoveryMate = trailer.vin;
    trailer.recoveryMate = tractor.vin;
  }
  return tractor;
}

const approaches = new WeakMap<Vehicle,{vin:string; pose:Pose}>();

export function collectFreight(w: World, cab: Vehicle, driver: Ped, dt: number) {
  const yard = heavyImpound(w.city);
  if (!yard) return false;
  if (reverseFreightExit(w,cab,dt)) return true;
  const record = w.registry.get(cab);
  if (!record?.recoveryMate) return false;
  const mate = w.registry.find(record.recoveryMate);
  if (!mate || mate.owner !== record.owner || !vehicle(mate.model).hitchAs ||
      !mate.slot || mate.impoundBay === undefined || !yard.bays.includes(mate.impoundBay)) return false;
  const trailer = w.registry.show(mate);
  delete cab.departureBay;
  if (Math.hypot(cab.body.x-yard.x,cab.body.y-yard.y) > 48) {
    driveTo(w,cab,driver,yard.x,yard.y,dt,{ram:false, speed:10, stopAt:5, frontage:w.map.nearestSegment(yard.x,yard.y).seg});
    return true;
  }
  let target = approaches.get(cab);
  if (!target || target.vin !== mate.vin) {
    target = {vin:mate.vin,pose:offset(trailer.body,(trailer.spec.length+cab.spec.length)/2+0.4)};
    approaches.set(cab,target);
  }
  if (Math.hypot(cab.body.vx,cab.body.vy) > 1.5 || !hitch(w,cab,trailer)) {
    manoeuvre(w,cab,target.pose,dt,{lot:yard.lot});
    return true;
  }
  delete cab.recoveryPose;
  approaches.delete(cab);
  beginFreightExit(w,cab);
  driver.ai!.drive = null;
  return true;
}
