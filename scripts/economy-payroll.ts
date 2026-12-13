// The #598 buyer lost staff after saving an established city. Use the original seed and firm.
import assert from 'node:assert/strict';
import { dailyNet, staffOf } from '../src/server/game/firms';
import { Room } from '../src/server/room';
import { agedCity } from './tests/economy-city';

const id = 1139;
const { room, player } = agedCity(1337, 70, 'Buyer');
player.bank = 100_000_000;
assert.equal(room.firms.buy(player, id), null);
function record(city: Room) {
  const firm = city.census.firms!.find(f => f.id === id);
  assert(firm && firm.player === player.ownerKey, 'owner missing');
  const staff = staffOf(city.census).get(id);
  assert(staff?.length, 'expected a staffed business');
  return { name: firm.name, owner: firm.player, employees: staff.map(p => p.id).sort((a, b) => a - b), net: dailyNet(firm, staff) };
}
const before = record(room);
await room.persist();
const reopened = new Room('LOAD', 1337, undefined, undefined, undefined, true);
reopened.stop();
assert.deepEqual(record(reopened), before, 'ownership, employees and earnings must survive reload');
console.log('Day 70 payroll survived reload', before);
