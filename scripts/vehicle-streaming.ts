// Exercise the population stream with two observers.
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { legallyParked } from '../src/server/game/ai/parking';
import { createCensus } from '../src/server/game/census';
import { RULES, pedIndex, vehicleIndex } from '../src/shared/packs';
import { LEVEL_BAND } from '../src/shared/world/levels';
import { World } from '../src/server/game/world';
import { Population } from '../src/server/game/systems/population';
import { removeVehicle, seatPed, spawnPed, spawnVehicle } from '../src/server/game/factory';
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

// Restore a cluster of saved VINs around the player in several ticks.
{
  const saved = new World(1337);
  const center = saved.city.parking.find(s => saved.city.parking.filter(o =>
    Math.hypot(o.x-s.x, o.y-s.y) < 95).length > 80)!;
  const bays = saved.city.parking.map((spot,index) => ({spot,index}))
    .filter(({spot}) => Math.hypot(spot.x-center.x,spot.y-center.y) < 95)
    .sort((a,b) => Math.hypot(a.spot.x-center.x,a.spot.y-center.y)-Math.hypot(b.spot.x-center.x,b.spot.y-center.y));
  const ids: string[] = [], used: {x:number;y:number}[] = [];
  for (const {spot,index} of bays) {
    if (used.some(s => Math.hypot(s.x-spot.x,s.y-spot.y)<9)) continue;
    used.push(spot);
    const v = spawnVehicle(saved, vehicleIndex('sedan'), spot.x, spot.y, spot.angle, 0,
      {owner:'house:1', slot:'parking:'+index});
    ids.push(v.vin); removeVehicle(saved,v,true);
    if (ids.length===32) break;
  }
  assert.equal(ids.length,32);
  const crowd = new Population(saved);
  const ped = spawnPed(saved,pedIndex('civilian'),center.x,center.y);
  const observer = {id:1,pid:ped.id,ownerKey:'returning'} as Player;
  ped.player=observer; saved.players.set(observer.id,observer);
  const live = () => ids.filter(id => saved.registry.liveVehicle(id));
  saved.rebuildHashes(); crowd.update(1/30);
  assert(live().length>0 && live().length<=16, 'limit parked vehicle work on the first tick');
  assert(saved.registry.liveVehicle(ids[0]), 'restore the closest VIN first');
  for (let i=0;i<14;i++) { saved.rebuildHashes(); crowd.update(1/30); }
  assert.deepEqual(live(),ids, 'restore the remaining VINs before the next half-second population refresh');
}

// On this long Bayhaven block the nearest junction belongs to a different street.
{
  const scene = new World(1337), x = 396.53, y = 1233.65;
  scene.registry.setCensus(createCensus(scene.city, scene.seed));
  assert(!scene.map.nearestNode(x, y).segs.includes(scene.map.nearestSegment(x, y).seg.id));
  const type = vehicleIndex('streetbike');
  const bike = spawnVehicle(scene, type, x, y, 0, 0, { owner: 'house:1' });
  const rider = spawnPed(scene, pedIndex('civilian'), x, y);
  bike.authorizedDriver = rider.id;
  seatPed(scene, rider, bike, 0);
  const registration = scene.registry.get(bike)!;
  const saved = structuredClone(scene.registry.save());
  const full = mock.method(scene.registry, 'availableParking', () => undefined);
  removeVehicle(scene, bike, true);
  scene.registry.update(() => true);
  assert(!scene.registry.liveVehicle(bike.vin), 'a full district cannot stream the motorcycle back into the lane');
  full.mock.restore();
  scene.time += 11;
  scene.registry.update(() => true);
  assert(registration.slot?.startsWith('parking:') && legallyParked(scene, scene.registry.show(registration)));
  assert.equal(scene.registry.atSlot(registration.slot!)?.vin, bike.vin);

  const original = saved[0], restored = new World(1337);
  const legacy = { ...structuredClone(original), vin: 'legacy-bike', holder: undefined, lastDriver: undefined };
  const player = { ...structuredClone(original), vin: 'player-bike', owner: 'player:test', lastDriver: 'player:test', holder: undefined };
  const stolen = { ...structuredClone(original), vin: 'stolen-bike', taken: true, reported: true, holder: undefined };
  restored.registry.load([original, legacy, player, stolen]);
  for (const r of [original, legacy]) {
    assert(r.slot?.startsWith('parking:') && legallyParked(restored, restored.registry.show(r)), 'saved NPC motorcycle keeps its VIN in a legal bay');
  }
  assert.notEqual(original.slot, legacy.slot);
  for (const r of [player, stolen]) {
    assert.equal(r.slot, undefined);
    assert.deepEqual(r.at, { x, y });
  }

  const gone = spawnVehicle(scene, type, x, y, 0);
  const driver = spawnPed(scene, pedIndex('civilian'), x, y);
  seatPed(scene, driver, gone, 0);
  removeVehicle(scene, gone);
  assert(!scene.registry.find(gone.vin) && !scene.registry.liveVehicle(gone.vin), 'removing an occupied bike cannot register it again');
}
console.log('Riderless motorcycles clear the travel lane after unloading, waiting for a bay and reopening a save.');

// A city with no open bays must not make a single despawn search the entire map.
{
  const scene = new World(1337), x = 396.53, y = 1233.65;
  scene.registry.setCensus(createCensus(scene.city, scene.seed));
  const bike = spawnVehicle(scene, vehicleIndex('streetbike'), x, y, 0, 0, { owner: 'house:1' });
  const driver = spawnPed(scene, pedIndex('civilian'), x, y);
  bike.authorizedDriver = driver.id;
  seatPed(scene, driver, bike, 0);
  const reg = scene.registry.get(bike)!;
  const full = mock.method(scene.registry, 'availableParking', () => undefined);
  removeVehicle(scene, bike, true, true);
  assert.equal(full.mock.callCount(), 0, 'unload does no bay search');
  scene.registry.advanceParking();
  assert(full.mock.callCount() > 0 && full.mock.callCount() <= 32, 'bounded parking slice');
  scene.registry.update(() => true);
  assert(!scene.registry.liveVehicle(bike.vin), 'pending motorcycles stay off the road');
  full.mock.restore();
  for (let i = 0; i < 300 && !reg.slot; i++) scene.registry.advanceParking();
  assert(reg.slot && scene.registry.atSlot(reg.slot)?.vin === bike.vin, 'resumed search parks the original VIN');
}

// At normal simulation speed the two districts get separate ticks in the same pass.
{
  let frame = 0;
  const fills: [number | string, number][] = [];
  w.traceStep = (id, op) => { if (op === 'Ambient traffic') fills.push([id, frame]); };
  for (; frame < 20; frame++) {
    w.time += 1 / 30;
    w.rebuildHashes();
    population.update(1 / 30);
  }
  w.traceStep = undefined;
  assert.deepEqual(fills.map(([id]) => id), [walker.id, rider.id]);
  assert(fills[0][1] < fills[1][1], 'ambient traffic searches are spread across ticks');
}

// A newly opened room has only its first player. Parking, resident work,
// street traffic, transit and sidewalk searches must still be separate.
{
  w.players.delete(rider.id);
  const first = new Population(w);
  const ops = ['Despawn', 'Resident routines', 'Ambient traffic', 'Station traffic', 'Ambient pedestrians'];
  const frames = new Map<string, number>();
  let frame = 0;
  w.traceStep = (_, op) => { if (ops.includes(op)) frames.set(op, frame); };
  for (; frame < 10; frame++) {
    w.time += 1 / 30;
    w.rebuildHashes();
    first.update(1 / 30);
  }
  w.traceStep = undefined;
  assert.equal(frames.size, ops.length);
  assert.equal(new Set(frames.values()).size, ops.length, 'the first player also gets staggered searches');
  console.log('First-player traffic, walkers, stations and resident work use separate ticks.');
}

// A resume must consult the current registration and observer, never the
// previous slice's decision. In particular, a deleted VIN stays gone.
{
  const scene = new World(1337), registry = scene.registry;
  const records = Array.from({ length: 12 }, (_, i) => {
    const car = spawnVehicle(scene, vehicleIndex('sedan'), 400 + 10 * i, 1200, 0, 0, { owner: 'player:test' });
    const r = registry.get(car)!;
    removeVehicle(scene, car, true);
    return r;
  });
  const tried: string[] = [];
  const show = mock.method(registry, 'showIfClear', (r: typeof records[number]) => { tried.push(r.vin); });
  registry.update(() => true, true);
  assert(registry.scanning && tried.length > 0 && tried.length <= 3);
  registry.forget(records[5]);
  records[6].stored = true;
  for (let i = 0; i < 15 && registry.scanning; i++) registry.advanceScan(x => x !== records[7].at.x);
  assert(!registry.scanning);
  assert.deepEqual(tried, records.filter((_, i) => i < 5 || i > 7).map(r => r.vin));
  show.mock.restore();
}
