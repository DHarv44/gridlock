// Exercise the population stream with two observers.
import assert from 'node:assert/strict';
import { RULES, pedIndex, vehicleIndex } from '../src/shared/packs';
import { LEVEL_BAND } from '../src/shared/world/levels';
import { World } from '../src/server/game/world';
import { Population } from '../src/server/game/systems/population';
import { removeVehicle, spawnPed, spawnVehicle } from '../src/server/game/factory';
import type { Player } from '../src/server/game/entities';

const w = new World(1337), population = new Population(w);
const tick = () => { w.time++; w.rebuildHashes(); population.update(1); };
function observer(x: number, y: number) {
  const ped = spawnPed(w, pedIndex('civilian'), x, y);
  const pl = { id: ped.id, pid: ped.id, ownerKey: String(ped.id) } as Player;
  ped.player = pl;
  w.players.set(pl.id, pl);
  return ped;
}
const index = w.city.parking.findIndex(s => s.x > 400 && s.y > 400 && s.lot === undefined);
assert(index >= 0);
const bay = w.city.parking[index];
const car = spawnVehicle(w, vehicleIndex('sedan'), bay.x, bay.y, bay.angle, 0,
  {owner: 'house:1', slot: 'parking:' + index});
const vin = car.vin;
removeVehicle(w, car, true);
const walker = observer(bay.x + 120, bay.y);
const rider = observer(bay.x + w.city.railway!.strip * LEVEL_BAND, bay.y);
tick();
const live = w.registry.liveVehicle(vin);
assert(live, 'saved car preloads before the walker reaches its block');
walker.body.x += 500;
tick();
assert.equal(w.registry.liveVehicle(vin), live, 'rider above the street keeps the same live car');
walker.body.x = bay.x + (RULES.spawnRadius[1] + RULES.despawnRadius) / 2;
rider.body.x = walker.body.x + 500;
tick();
assert.equal(w.registry.liveVehicle(vin), live, 'stepping outside the load radius preserves the car');
walker.body.x += 300;
tick();
assert(!w.registry.liveVehicle(vin), 'unloads beyond both observers');
assert.equal(w.registry.atSlot('parking:' + index)?.vin, vin);
walker.body.x = bay.x + 110;
tick();
assert.equal(w.registry.liveVehicle(vin)?.vin, vin, 'walking back restores the same registration');

// A saved vehicle away from a marked bay also streams back before the player arrives.
const lane = w.city.segs.find(s => s.axis === 'h' && s.x1 - s.x0 > 90)!;
const loose = spawnVehicle(w, vehicleIndex('sedan'), lane.x0 + 30, lane.y0, 0, 0, {owner: 'house:2'});
removeVehicle(w, loose, true);
walker.body.x = loose.body.x + 125;
walker.body.y = loose.body.y;
w.rebuildHashes();
w.registry.update();
assert(w.registry.liveVehicle(loose.vin), 'unslotted vehicle preloads at 125 m');
console.log('Parking preload, observer handoff, retention, unload and VIN restoration passed.');

// Only one free slot: choose the close registration over an earlier map bucket.
const limited = new World(1337), stream = new Population(limited);
const farIndex = limited.city.parking.findIndex(s => s.x < bay.x - 65 &&
  Math.hypot(s.x - bay.x, s.y - bay.y) < 145 && s.y <= bay.y);
assert(farIndex >= 0);
for (const i of [farIndex, index]) {
  const s = limited.city.parking[i];
  const parked = spawnVehicle(limited, vehicleIndex('sedan'), s.x, s.y, s.angle, 0,
    {owner: 'house:1', slot: 'parking:' + i});
  removeVehicle(limited, parked, true);
}
const observerPed = spawnPed(limited, pedIndex('civilian'), bay.x, bay.y);
const player = {id: 1, pid: observerPed.id, ownerKey: 'observer'} as Player;
observerPed.player = player;
limited.players.set(player.id, player);
const original = {vehicleCap: RULES.vehicleCap, carCap: RULES.carCap};
try {
  RULES.vehicleCap = 1; RULES.carCap = 0;
  limited.rebuildHashes();
  stream.update(1);
  assert(limited.registry.liveVehicle(limited.registry.atSlot('parking:' + index)!.vin));
  assert(!limited.registry.liveVehicle(limited.registry.atSlot('parking:' + farIndex)!.vin));
} finally { Object.assign(RULES, original); }
console.log('Nearby parked vehicle wins the final streaming slot.');
