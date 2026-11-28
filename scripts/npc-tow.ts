import { findRoute, laneOf } from '../src/server/game/ai/route';
import assert from 'node:assert/strict';
import { stepVehicle } from '../src/shared/sim/physics';
import { obbVsObb } from '../src/shared/sim/dynamic';
import { driveTo } from '../src/server/game/ai/driving';
import { World } from '../src/server/game/world';
import { impound } from '../src/shared/world/impound';
import { pedIndex, vehicleIndex } from '../src/shared/packs';
import { spawnVehicle, seatPed, spawnPed, unseatPed } from '../src/server/game/factory';
import { updateTowing } from '../src/server/game/systems/towing';
import { updateVehicles, updateNpcPeds } from '../src/server/game/systems/movement';
import { resolveContacts } from '../src/server/game/systems/contacts';
import { updateAi } from '../src/server/game/ai/brain';
import { createCensus } from '../src/server/game/census';
import { HouseholdParking } from '../src/server/game/householdParking';
import { ResidentPool } from '../src/server/game/residentPool';
import { mayEnter, obstructedTurn } from '../src/server/game/ai/junctions';
import { obstructsRoad } from '../src/server/game/ai/roadObstruction';
import { footDestination } from '../src/server/game/ai/commute';

const w = new World(1337), yard = impound(w.city)!;
assert(yard);
const census = createCensus(w.city, w.seed);
w.registry.setCensus(census);
const home = census.households.reduce((a, b) => {
  function distance(lot: number) { const p = footDestination(w, lot).entrance; return Math.hypot(p.x - yard.x, p.y - yard.y); }
  return distance(a.lot) < distance(b.lot) ? a : b;
});
const node = w.map.nearestNode(yard.x + 420, yard.y - 250);
const car = spawnVehicle(w, vehicleIndex('suv'), node.x, node.y, 0.3, 3, { owner: 'house:' + home.id });
// Abandon a Bastion at a junction with a stationary queue on the shortest approach.
const player = spawnPed(w, pedIndex('civilian'), node.x, node.y);
player.player = { id: 1, pid: player.id, ownerKey: 'driver' } as import('../src/server/game/entities').Player;
seatPed(w, player, car, 0);
unseatPed(w, player, false);
player.body.x = node.x + node.wv; player.body.y = node.y + node.wh;
const route = findRoute(w, w.map.nearestNode(yard.x, yard.y).id, node.id);
const incoming = w.city.segs[node.segs.find(id => {
  const s = w.city.segs[id]; return s.a === route[route.length - 2] || s.b === route[route.length - 2];
})!];
const lane = laneOf(w, incoming, incoming.b === node.id ? 1 : -1, 0);
for (const gap of [2, 9, 16]) {
  const vehicle = spawnVehicle(w, vehicleIndex('van'), lane.ex - gap * lane.hx, lane.ey - gap * lane.hy, Math.atan2(lane.hy, lane.hx));
  const occupant = spawnPed(w, pedIndex('civilian'), vehicle.body.x, vehicle.body.y);
  seatPed(w, occupant, vehicle, 0);
  occupant.player = player.player; // Keep the test queue stationary.
}
const record = w.registry.get(car)!;
record.taken = record.reported = true;
let hitched = false;
for (let i = 0; i < 30 * 295; i++) {
  w.time += 1 / 30; w.rebuildHashes(); updateAi(w, 1 / 30); updateTowing(w, 1 / 30);
  updateVehicles(w, 1 / 30); w.rebuildHashes(); resolveContacts(w);
  if (car.towedBy && !hitched) {
    const restarted = new World(1337);
    restarted.registry.load(structuredClone(w.registry.save()));
    const recovered = restarted.registry.find(car.vin)!;
    assert.equal(recovered.slot, 'parking:' + record.impoundBay);
    assert(recovered.reported && recovered.taken);
    hitched = true;
  }
  if (record.impoundBay !== undefined && record.slot) break;
}
assert(hitched, 'truck reached the disabled car and loaded it');
assert(record.slot && record.impoundBay !== undefined, 'truck deposited the car at the impound');
const saved = structuredClone(w.registry.save());
const reloaded = new World(1337); reloaded.registry.load(saved);
assert.equal(reloaded.registry.find(car.vin)?.slot, record.slot);
assert.equal(reloaded.registry.find(car.vin)?.owner, record.owner);
const pool = new ResidentPool(w, census, new HouseholdParking(w, census));
for (let i = 0; i < 30 * 500 && !car.seats[0]; i++) {
  w.time += 1 / 30; w.rebuildHashes(); if (i % 15 === 0) pool.update();
  updateAi(w, 1 / 30); updateNpcPeds(w, 1 / 30);
}
assert.equal(w.peds.get(car.seats[0])?.resident?.household, home.id, 'household member walks to and collects original vehicle');
assert.equal(record.impoundBay, undefined);
console.log('Tow truck collected the obstruction; impound survived reload and the household reclaimed its VIN.');

const j = w.city.nodes.find(n => n.lights && n.segs.length === 4 && n.wv >= 12 && n.wh >= 12)!;
const approach = spawnVehicle(w, vehicleIndex('sedan'), j.x - j.wv / 2 - 5, j.y + 1.8, 0);
const exit = { x: j.x + j.wv / 2 + 1, y: j.y + 1.8 };
const van = spawnVehicle(w, vehicleIndex('van'), j.x + j.wv / 2 - 0.25, j.y - j.wh / 2 + 0.25, 1.1);
w.rebuildHashes();
assert(obstructsRoad(w, van.body.x, van.body.y, van.body.angle, van.spec));
assert(mayEnter(w, approach, j, 'h', exit));
assert(!obstructedTurn(w, approach, j, [exit]), 'crosswalk obstruction leaves straight movement open');
assert(obstructedTurn(w, approach, j, [van.body]), 'driver must avoid the blocked turn');

// An occupied queue lies between the truck and its pickup. Check real contact
// resolution too: even a low throttle floor can shove a whole row of cars.
{
  const scene = new World(1337);
  const s = scene.city.segs.find(s => s.axis === 'h' && s.lanes === 1 && s.x1 - s.x0 > 100)!;
  const x = s.x0 + 25, y = s.y0 + 1.8;
  const truck = spawnVehicle(scene, vehicleIndex('towtruck'), x, y, 0);
  const operator = spawnPed(scene, pedIndex('civilian'), x, y);
  seatPed(scene, operator, truck, 0);
  truck.recoveryDriver = operator.id;
  const queue = [14, 19.5, 25].map(dx => {
    const car = spawnVehicle(scene, vehicleIndex('sedan'), x + dx, y, Math.PI);
    seatPed(scene, spawnPed(scene, pedIndex('civilian'), x + dx, y), car, 0);
    return car;
  });
  for (let tick = 0; tick < 450; tick++) {
    scene.time += 1 / 30; scene.rebuildHashes();
    driveTo(scene, truck, operator, x + 35, y, 1 / 30, {stopAt: 5, ram: false, speed: 14});
    updateVehicles(scene, 1 / 30); scene.rebuildHashes(); resolveContacts(scene);
  }
  assert(truck.body.x > x + 1 && truck.ctl.handbrake, 'truck approaches and holds behind the obstruction');
  for (const [i, car] of queue.entries()) assert(Math.abs(car.body.x - (x + 14 + i * 5.5)) < 0.02, 'tow truck never pushes the queue');
}

// A pickup across the centreline must yield to the sedan approaching that lane.
{
  const scene = new World(1337);
  const s = scene.city.segs.find(s => s.axis === 'h' && s.lanes === 1 && s.x1 - s.x0 > 100)!;
  const x = s.x0 + 35;
  const truck = spawnVehicle(scene, vehicleIndex('towtruck'), x, s.y0 + 1.8, 0);
  const operator = spawnPed(scene, pedIndex('civilian'), x, truck.body.y);
  seatPed(scene, operator, truck, 0);
  truck.recoveryDriver = operator.id;
  const other = spawnVehicle(scene, vehicleIndex('sedan'), x + 18, s.y0 - 1.8, Math.PI);
  other.body.vx = -8;
  let waited = false, resumed = false;
  for (let tick = 0; tick < 240; tick++) {
    scene.time += 1 / 30; scene.rebuildHashes();
    driveTo(scene, truck, operator, x + 10, s.y0 - 2, 1 / 30, {stopAt: 2, ram: false, speed: 10});
    stepVehicle(truck.body, truck.spec, truck.ctl, 1 / 30, scene.statics, true);
    other.body.x += other.body.vx / 30;
    const box = (v: typeof truck) => ({...v.body, hl: v.spec.length / 2, hw: v.spec.width / 2});
    assert(!obbVsObb(box(truck), box(other)), 'oncoming sedan has a clear passage');
    if (other.body.x > x) waited ||= truck.ctl.handbrake;
    if (other.body.x < x - 7) resumed ||= truck.body.x > x + 4;
  }
  assert(waited && resumed, 'tow operator waits for opposing traffic and resumes the pickup');
}
