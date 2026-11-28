import assert from 'node:assert/strict';
import { World } from '../src/server/game/world';
import { impound } from '../src/shared/world/impound';
import { vehicleIndex } from '../src/shared/packs';
import { spawnVehicle } from '../src/server/game/factory';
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
const car = spawnVehicle(w, vehicleIndex('sedan'), node.x, node.y, 0.3, 3, { owner: 'house:' + home.id });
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
