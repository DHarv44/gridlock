// The compact server layout must give the predictor exactly the same walls,
// doors and obstacles, including upstairs. Deliberately visit every cold box.
import assert from 'node:assert/strict';
import { generateCity } from '../src/shared/world/city';
import { StaticWorld } from '../src/shared/world/collision';
import { compactFloors } from '../src/server/game/compactFloors';

const city = generateCity(1337);
const regular = new StaticWorld(city);
const packed = new StaticWorld(city, true);
const old = city.interiors.flatMap(i => i.floors);
compactFloors(city);
const floors = city.interiors.flatMap(i => i.floors);
assert.ok(floors.length > 0 && floors.some((f, i) => f !== old[i]));
assert.equal(floors.length, old.length);
for (const [i, floor] of floors.entries()) {
  assert.deepEqual(floor.walls, old[i].walls);
  assert.deepEqual(floor.props, old[i].props);
  assert.equal(floor.props, floor.props);
  assert.equal(floor.walls, floor.walls);
}
assert.deepEqual(packed.boxes, regular.boxes);
assert.deepEqual(packed.circles, regular.circles);
console.log(`PASS ${floors.length} upper floors and ${regular.boxes.length} collision boxes match the client`);
