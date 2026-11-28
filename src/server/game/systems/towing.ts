// Bayhaven's municipal flatbed. Each room runs one recovery at a time.
import { pedWith, vehicleIndex, VEHICLES } from '../../../shared/packs';
import { impound } from '../../../shared/world/impound';
import { driveTo } from '../ai/driving';
import { obstructsRoad } from '../ai/roadObstruction';
import { parkingFits } from '../ai/parking';
import type { Vehicle } from '../entities';
import { removeVehicle, seatPed, spawnPed, spawnVehicle } from '../factory';
import type { World } from '../world';

interface Job { truck: Vehicle; car: Vehicle; bay: number; originalPersistent: boolean; started: number; enteringYard?: boolean }
interface Service { scan: number; since: Map<number, number>; job?: Job }
const services = new WeakMap<World, Service>();
const empty = (v: Vehicle) => !v.seats.some(Boolean);
const stopped = (v: Vehicle) => Math.hypot(v.body.vx, v.body.vy) < 0.6;

export function updateTowing(w: World, dt: number) {
  const yard = impound(w.city);
  if (!yard) return;
  let service = services.get(w);
  if (!service) { service = { scan: 0, since: new Map() }; services.set(w, service); }
  if (!service.job) {
    if (w.time < service.scan) return;
    service.scan = w.time + 2;
    const reserved = [...w.registry.registrations()].find(r => r.towReservation !== undefined);
    const pending = reserved && w.registry.show(reserved);
    const seen = new Set<number>();
    for (const car of pending ? [pending] : w.vehicles.values()) {
      const r = w.registry.get(car);
      if (!r || car.spec.movement !== 'wheels' || car.spec.trailer || car.spec.length > 6 ||
        car.wrecked || car.burning >= 0 || !empty(car) || !stopped(car) || r.impoundBay !== undefined ||
        !obstructsRoad(w, car.body.x, car.body.y, car.body.angle, car.spec)) continue;
      const parked = car.spot >= 0 && w.city.parking[car.spot];
      if (parked && Math.hypot(parked.x - car.body.x, parked.y - car.body.y) < 0.4 &&
        Math.abs(Math.sin(parked.angle - car.body.angle)) < 0.08) continue;
      seen.add(car.id);
      const since = service.since.get(car.id) ?? w.time;
      service.since.set(car.id, since);
      if (!pending && w.time - since < 20) continue;
      const free = (i: number) => !w.registry.atSlot('parking:' + i) && parkingFits(w, car.spec, w.city.parking[i]);
      const bay = r.towReservation !== undefined && yard.bays.includes(r.towReservation) && free(r.towReservation)
        ? r.towReservation : yard.bays.find(free);
      if (bay === undefined) continue;
      const pose = { x: yard.x, y: yard.y, angle: Math.atan2(yard.fy, yard.fx) };
      const type = vehicleIndex('towtruck');
      if (!parkingFits(w, VEHICLES[type], pose)) continue;
      const truck = spawnVehicle(w, type, pose.x, pose.y, pose.angle, 7, { publicService: true });
      const driver = spawnPed(w, pedWith('civilian'), pose.x, pose.y);
      seatPed(w, driver, truck, 0);
      truck.recoveryDriver = driver.id;
      truck.persistent = true;
      r.towReservation = bay;
      service.job = { truck, car, bay, originalPersistent: car.persistent, started: w.time };
      car.persistent = true;
      service.since.clear();
      break;
    }
    if (pending && reserved && !seen.has(pending.id)) delete reserved.towReservation;
    for (const id of service.since.keys()) if (!seen.has(id)) service.since.delete(id);
    return;
  }
  const { truck, car, bay, originalPersistent, started } = service.job;
  const driver = w.peds.get(truck.seats[0]), record = w.registry.get(car);
  const target = w.city.parking[bay];
  if (!driver || driver.dead || truck.wrecked || truck.burning >= 0 || car.wrecked || !record ||
    !w.vehicles.has(car.id) || !empty(car) || w.time - started > 300 ||
    (!car.towedBy && !obstructsRoad(w, car.body.x, car.body.y, car.body.angle, car.spec))) {
    car.persistent = originalPersistent;
    car.body.alt = 0;
    delete car.towedBy;
    if (record) { delete record.impoundBay; delete record.towReservation; }
    removeVehicle(w, truck);
    delete service.job;
    return;
  }
  if (!car.towedBy) {
    const reach = truck.spec.length / 2 + car.spec.width / 2 + 2;
    const dist = driveTo(w, truck, driver, car.body.x, car.body.y, dt, { stopAt: reach, ram: false, speed: 14 });
    if (dist > reach + 1.5 || Math.hypot(truck.body.vx, truck.body.vy) > 3 || w.statics.raycast(truck.body.x, truck.body.y, car.body.x, car.body.y, 1)) return;
    w.registry.leaveSlot(car);
    car.spot = -1;
    car.towedBy = truck.id;
    delete record.towReservation;
    record.impoundBay = bay;
    driver.ai!.drive = null;
  }
  // Follow the entrance to the aisle beside the reserved bay.
  const depth = (target.x - yard.x) * yard.fx + (target.y - yard.y) * yard.fy;
  const aisle = { x: yard.x + depth * yard.fx, y: yard.y + depth * yard.fy };
  const close = Math.hypot(truck.body.x - yard.x, truck.body.y - yard.y) < 8;
  if (close) service.job.enteringYard = true;
  const approach = service.job.enteringYard ? aisle : yard;
  const dist = driveTo(w, truck, driver, approach.x, approach.y, dt, { stopAt: 2, ram: false, speed: 12 });
  const b = truck.body;
  Object.assign(car.body, {
    x: b.x - 1.5 * Math.cos(b.angle), y: b.y - 1.5 * Math.sin(b.angle), angle: b.angle, alt: 1,
    vx: b.vx, vy: b.vy, av: b.av
  });
  if (!service.job.enteringYard || dist > 4 || !stopped(truck) || !parkingFits(w, car.spec, target, car, truck)) return;
  Object.assign(car.body, { x: target.x, y: target.y, angle: target.angle, alt: 0, vx: 0, vy: 0, av: 0 });
  delete car.towedBy;
  car.persistent = originalPersistent;
  car.spot = bay;
  w.registry.parkHousehold(record, bay);
  delete record.parkedLot;
  removeVehicle(w, truck);
  delete service.job;
}
