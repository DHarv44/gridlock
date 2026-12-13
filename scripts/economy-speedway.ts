// Derive the closed sites from the map independently of the server's exclusion predicate.
import assert from 'node:assert/strict';
import { Room } from '../src/server/room';
import { SERVICES } from '../src/shared/packs';

const room = new Room('LOTS', 1337);
room.stop();
const { city } = room.world;
const closed = new Set(city.lots.filter(lot => lot.campus !== undefined &&
  SERVICES[lot.campus]?.id === 'speedway' && lot.building &&
  !city.interiors.some(i => i.place.lot === lot.id)).map(lot => lot.id));
assert.equal(closed.size, 4, 'expected four sealed speedway buildings');
function check(cityRoom: Room) {
  const { census, housing } = cityRoom;
  assert(housing);
  const homes = housing.homes();
  assert(homes.length > 0 && census.residents.length > 0, 'expected a populated housing market');
  assert(!homes.some(h => closed.has(h.lot)), 'a sealed building entered the housing market');
  assert(!census.households.some(h => closed.has(h.lot)), 'a household occupies a sealed building');
  assert(!census.residents.some(r => r.job && closed.has(r.job.lot)), 'a worker was assigned to a sealed building');
}
check(room);
await room.persist();
const restored = new Room('LOTS', 1337, undefined, undefined, undefined, true);
restored.stop();
check(restored);
console.log('Four closed track buildings excluded from housing and jobs before and after reload');
