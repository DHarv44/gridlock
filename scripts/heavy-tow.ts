import { fitsFlatbed, towAxle } from '../src/shared/sim/wheelLift';
import assert from 'node:assert/strict';
import { angleDiff } from '../src/shared/math';
import { vehicle, vehicleIndex, pedIndex } from '../src/shared/packs';
import { impound } from '../src/shared/world/impound';
import { obbVsObb } from '../src/shared/sim/dynamic';
import { createCensus } from '../src/server/game/census';
import { inspectEntity } from '../src/server/game/inspection';
import type { RoadNode } from '../src/shared/world/cityTypes';
import { World } from '../src/server/game/world';
import { seatPed, spawnPed, spawnVehicle } from '../src/server/game/factory';
import { laneOf } from '../src/server/game/ai/route';
import { cruise } from '../src/server/game/ai/driving';
import { clearBody, forkDistance, offset } from '../src/server/game/ai/wheelLift';
import { legallyParked } from '../src/server/game/ai/parking';
import { activeTow, towStatus, updateTowing } from '../src/server/game/systems/towing';
import { updateVehicles } from '../src/server/game/systems/movement';
import { resolveContacts } from '../src/server/game/systems/contacts';
import type { Vehicle } from '../src/server/game/entities';

const dt = 1 / 30;
const box = (v: Vehicle) => ({ ...v.body, hl: v.spec.length / 2, hw: v.spec.width / 2 });
// The recording shows a truck hooked at its rear axle, with an occupied
// Regent at the load's back corner and traffic waiting on both cross streets.
function stageJunction(w: World, node: RoadNode, truck: Vehicle, car: Vehicle) {
  assert.equal(car.liftedEnd, -1);
  Object.assign(car.body, { x: node.x, y: node.y + 2, angle: 0.96, vx: 0, vy: 0, av: 0 });
  const axle = offset(car.body, towAxle(car.spec, -1));
  Object.assign(truck.body, offset({ ...axle, angle: -1.17 }, forkDistance(truck, car, -1)), { vx: 0, vy: 0, av: 0 });
  const spawn = (id: string, x: number, y: number, angle: number) => {
    const v = spawnVehicle(w, vehicleIndex(id), x, y, angle, 4, { publicService: true });
    const driver = spawnPed(w, pedIndex('civilian'), x, y);
    seatPed(w, driver, v, 0);
    v.ctl.handbrake = true;
    return { v, driver, x, y };
  };
  const sedan = spawn('sedan', car.body.x - 7, car.body.y - 1.6, -1.20);
  let clear = sedan.v.body.x, touches = car.body.x;
  for (let i = 0; i < 20; i++) {
    sedan.v.body.x = (clear + touches) / 2;
    if (obbVsObb(box(sedan.v), box(car))) touches = sedan.v.body.x;
    else clear = sedan.v.body.x;
  }
  sedan.x = sedan.v.body.x = clear - 0.015;
  const east = spawn('bus', node.x + node.wv / 2 + 7, node.y - 1.8, Math.PI);
  const west = spawn('muscle', node.x - node.wv / 2 - 4, node.y + 1.8, -0.76);
  w.rebuildHashes();
  assert(!obbVsObb(box(sedan.v), box(car)) && !clearBody(w, car, car.body, truck), 'real bumpers clear, planning margin occupied');
  assert(!clearBody(w, car, { ...car.body, x: car.body.x - 0.1 }, truck, car.body), 'reject movement into the occupied sedan');
  return [sedan, east, west];
}

for (const [model, queue] of [['bus'], ['limo'], ['boxtruck'], ['boxtruck', 'hold'], ['boxtruck', 'cruise']]) {
  const w = new World(1337), yard = impound(w.city)!;
  const node = w.map.nearestNode(yard.x + 160, yard.y - 80);
  const car = spawnVehicle(w, vehicleIndex(model), node.x, node.y, 0.67, 3, { owner: 'house:test' });
  const record = w.registry.get(car)!;
  const census = createCensus(w.city, w.seed);
  let traffic: ReturnType<typeof stageJunction> | undefined;
  let stagedAt = 0, clearedAt = 0, inspected = false;
  record.taken = record.reported = true;
  const road = node.segs.map(i => w.city.segs[i]).find(s => s.axis === 'v' && s.b === node.id)!;
  const lane = laneOf(w, road, 1, 0);
  let waiting: Vehicle | undefined, crossed = false, swung = false, hitched = false, reserved = false, returned = false;
  for (let tick = 0; tick < 30 * 380; tick++) {
    // A commuter reaches the stop line as the operator backs onto the bus axle.
    if (model === 'bus' && !waiting && towStatus(w).includes('wrecker – hook')) {
      waiting = spawnVehicle(w, vehicleIndex('sedan'), lane.ex, lane.ey - 2, Math.PI / 2);
      seatPed(w, spawnPed(w, pedIndex('civilian'), waiting.body.x, waiting.body.y), waiting, 0);
    }
    w.time += dt; w.rebuildHashes();
    if (waiting) cruise(w, waiting, w.peds.get(waiting.seats[0])!, dt);
    if (queue === 'cruise') for (const actor of traffic ?? []) cruise(w, actor.v, actor.driver, dt);
    updateTowing(w, dt); updateVehicles(w, dt); w.rebuildHashes(); resolveContacts(w);
    const truck = [...w.vehicles.values()].find(v => v.spec.id === 'wrecker')!;
    if (queue && !traffic && towStatus(w).includes('wrecker – haul')) {
      traffic = stageJunction(w, node, truck, car); stagedAt = w.time;
    }
    if (traffic) {
      if (queue === 'hold') {
        for (const actor of traffic) {
          assert(Math.hypot(actor.v.body.x - actor.x, actor.v.body.y - actor.y) < 0.02, 'keep the waiting vehicles in place');
          assert(!obbVsObb(box(car), box(actor.v)) && !obbVsObb(box(truck), box(actor.v)));
        }
      }
      const junction = { x: node.x, y: node.y, angle: 0, hl: node.wv / 2, hw: node.wh / 2 };
      if (!clearedAt && !obbVsObb(box(car), junction) && !obbVsObb(box(truck), junction)) clearedAt = w.time;
      if (!inspected && towStatus(w).includes('clearing the intersection')) {
        for (const id of [truck.id, truck.recoveryDriver!]) {
          const rows = inspectEntity(w, census, id)?.rows;
          assert.equal(rows?.find(([key]) => key === 'Activity')?.[1], 'Clearing the intersection with the load');
          assert.equal(rows?.find(([key]) => key === 'Job')?.[1], 'Tow operator');
        }
        inspected = true;
      }
      if (!clearedAt) assert(w.time - stagedAt < 45, 'cab and load both clear the occupied intersection');
    }
    const flatbed = [...w.vehicles.values()].find(v => v.spec.id === 'towtruck')!;
    assert(Math.hypot(flatbed.body.x - yard.standby.x, flatbed.body.y - yard.standby.y) < 0.1);
    if (activeTow(w)) assert(activeTow(w)!.heavy);
    if (!reserved && record.towReservation !== undefined) {
      assert.equal(record.towReservation, yard.heavyBay[0]); reserved = true;
      for (const i of yard.heavyBay) assert(!w.registry.availableParking(vehicle('compact'), i, 'another-vin'));
      const restart = new World(1337);
      restart.registry.load(structuredClone(w.registry.save()));
      restart.rebuildHashes(); updateTowing(restart, dt);
      assert(activeTow(restart)?.heavy, 'pending heavy call survives restart');
    }
    if (waiting && !hitched && !car.towedBy) assert(waiting.body.y < node.y, 'queue stays upstream of the diagonal bus');
    if (car.towedBy) {
      if (!hitched) {
        const restart = new World(1337); restart.registry.load(structuredClone(w.registry.save()));
        const saved = restart.registry.find(car.vin)!;
        for (const i of yard.heavyBay) assert.equal(restart.registry.atSlot('parking:' + i)?.vin, car.vin);
        assert(saved.taken && saved.reported && saved.owner === record.owner);
      }
      hitched = true;
      assert.equal(car.towedBy, truck.id);
      if (truck.wheelLoad) {
        const fork = offset(truck.body, -forkDistance(truck, car, car.liftedEnd!)), axle = offset(car.body, towAxle(car.spec, car.liftedEnd!));
        assert(Math.hypot(fork.x - axle.x, fork.y - axle.y) < 0.08, 'axle stays on the fork');
        assert(!obbVsObb(box(truck), box(car)), 'load clears the wrecker');
        const yaw = Math.abs(angleDiff(truck.body.angle, car.body.angle + (car.liftedEnd! < 0 ? Math.PI : 0)));
        if (car.body.alt > 0.3 && yaw > 0.3) swung = true;
      }
      if (waiting && waiting.body.y > node.y + node.wh / 2 + 3 && !record.slot) crossed = true;
    }
    if (record.slot && !activeTow(w) && towStatus(w).includes('standing by')) {
      assert(Math.hypot(truck.body.x - yard.heavyStandby.x, truck.body.y - yard.heavyStandby.y) < 0.2);
      returned = true; break;
    }
  }
  assert(reserved && hitched && swung && returned, model + ' completes heavy recovery and returns to standby, ' + towStatus(w));
  if (model === 'bus') assert(crossed, 'cross traffic resumes before the bus reaches the yard');
  assert(legallyParked(w, car) && car.body.alt === 0 && record.reported && record.taken);
  assert.deepEqual(record.parkingSpaces, yard.heavyBay);
  if (queue) {
    assert(inspected && clearedAt && returned);
    if (queue === 'cruise') assert(Math.hypot(traffic![0].v.body.x - node.x, traffic![0].v.body.y - node.y) > 12,
      'the occupied sedan resumes its trip');
    console.log('Occupied junction cleared in ' + (clearedAt - stagedAt).toFixed(1) + 's (' + queue + ')');
  }
  console.log(model + ' delivered and wrecker back at standby');
}

const flatbed = vehicle('towtruck');
assert(fitsFlatbed(vehicle('pickup'), flatbed));
assert(!fitsFlatbed(vehicle('monster'), flatbed), 'wide wheels would overhang the deck');
assert(!fitsFlatbed(vehicle('ambulance'), flatbed), 'a regular bay can fit a vehicle that overhangs the deck');

// An occupied bus, an articulated rig, and a heavy call with a full bay
// leave both trucks available for an ordinary abandoned sedan.
{
  const w = new World(1337), yard = impound(w.city)!;
  const bay = yard.heavyBay[0], p = yard.heavyDrop;
  const parked = spawnVehicle(w, vehicleIndex('bus'), p.x, p.y, p.angle, 2, { owner: 'house:parked' });
  assert(w.registry.parkHousehold(w.registry.get(parked)!, bay));
  const n = w.map.nearestNode(yard.x + 110, yard.y + 130);
  const spawn = (id: string, dx: number) => spawnVehicle(w, vehicleIndex(id), n.x + dx, n.y, 0, 3, { owner: 'house:' + id });
  const occupied = spawn('bus', 0);
  seatPed(w, spawnPed(w, pedIndex('civilian'), n.x, n.y), occupied, 0);
  spawn('semi', 30); spawn('limo', 55);
  for (let tick = 0; tick <= 25; tick++) { w.time = tick; w.rebuildHashes(); updateTowing(w, dt); }
  assert(!activeTow(w));
  const sedan = spawn('sedan', 80);
  for (let tick = 26; tick < 55; tick++) { w.time = tick; w.rebuildHashes(); updateTowing(w, dt); }
  assert(activeTow(w) && !activeTow(w)!.heavy && w.registry.get(sedan)?.towReservation !== undefined);
}
