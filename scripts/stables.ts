// A real purchase, closed stalls, night turnout, multiplayer, reload and both recall paths.
import assert from 'node:assert/strict';
import { Room } from '../src/server/room';
import { RULES, vehicleIndex } from '../src/shared/packs';
import { buildSnapshot } from '../src/server/game/systems/snapshot';
import { callMount } from '../src/server/game/systems/mounts';
import { callCar, canDeliver } from '../src/server/game/systems/carDelivery';
import { seatPed, spawnVehicle, unseatPed } from '../src/server/game/factory';
import { deterministic } from '../src/server/game/determinism';
import type { YouState } from '../src/shared/protocol';

deterministic();
function join(room: Room, name: string) {
  const pl = room.join(name, { send() {}, close() {} });
  room.stop();
  if (typeof pl === 'string') throw Error(pl);
  return pl;
}
const room = new Room('BAYS', RULES.citySeed), w = room.world;
const rider = join(room, 'Rider'), guest = join(room, 'Guest');
const [id, barn] = [...w.stables.barns][0], place = w.city.services[id], counter = place.counter!;
const at = (hour: number) => {
  w.gameMinutes = hour * 60;
  for (let i = 0; i < 60; i++) room.tick();
};
const me = w.peds.get(rider.pid)!;
const stand = () => Object.assign(me.body, { x: counter.x, y: counter.y });
const board = () => room.econ.buy(rider, 'stable', '', id);
stand();
rider.cash = 100000;
assert.equal(room.econ.buy(rider, 'vehicle', 'quarter_horse', id), null);
const v = w.vehicles.get(rider.mount!)!, vin = v.vin, record = w.registry.get(v)!;
assert.ok(board(), 'cannot stable from the yard');
seatPed(w, me, v, 0);
Object.assign(v.body, { x: barn.room.x, y: barn.room.y });
assert.ok(board(), 'dismount before boarding');
unseatPed(w, me, true);
Object.assign(w.peds.get(guest.pid)!.body, { x: counter.x, y: counter.y });
guest.mount = v.id;
assert.ok(room.econ.buy(guest, 'stable', '', id), 'another rider cannot board my horse');
assert.equal(w.registry.liveVehicle(vin), v);
stand();
assert.equal(board(), null);
assert.ok(board(), 'duplicate request declined');
assert.equal(record.stable?.bay, 0);
assert.equal(w.registry.liveVehicle(vin), undefined);
assert.ok(!canDeliver(w, record));
assert.equal(barn.stalls.length, 10);
assert.ok(barn.stalls.every(s => !w.statics.resolveCircle({ x: s.x, y: s.y }, 0.6)));
const snap = (pl: typeof rider) => {
  pl.sent.clear();
  return buildSnapshot(w, pl) as { e: number[][]; you: YouState };
};
assert.deepEqual(snap(rider).you.stalls, [[id, 1, v.type]]);
assert.equal(snap(guest).you.stalls, undefined);
assert.ok(snap(guest).e.some(row => row[0] === barn.stalls[0].row![0]), 'visitors see the horse');
console.log('Boarding, ownership, stall geometry and snapshots passed');
at(20);
assert.equal(barn.stalls.filter(s => s.overnight).length, 9);
const herd = barn.stalls.flatMap(s => s.overnight ?? []);
assert.ok(herd.every(h => !w.vehicles.has(h.id)));
assert.equal(barn.stalls[0].ownerHorse, record);
at(6);
assert.ok(herd.every(h => w.vehicles.get(h.id) === h), 'same horses return at dawn');
assert.equal(barn.stalls.filter(s => s.row).length, 1);
console.log('Overnight occupancy and morning turnout passed');
await room.persist();
const reopened = new Room('BAYS', RULES.citySeed), world = reopened.world;
const owner = join(reopened, 'Rider'), horse = world.registry.find(vin)!;
assert.equal(world.stables.barns.get(id)!.stalls[0].ownerHorse, horse);
assert.ok(horse.stable && horse.stored);
const p = world.peds.get(owner.pid)!;
Object.assign(p.body, { x: counter.x, y: counter.y });
callMount(world, owner);
const back = world.registry.liveVehicle(vin)!;
assert.equal(back.id, owner.mount);
assert.deepEqual(back.tack, v.tack);
assert.equal(horse.stable, undefined);
assert.equal(world.stables.barns.get(id)!.stalls[0].row, undefined);
assert.equal(reopened.econ.buy(owner, 'stable', '', id), null);
const node = world.city.nodes[Math.floor(world.city.nodes.length / 3)];
Object.assign(p.body, { x: node.x, y: node.y });
world.time += 2;
callCar(world, owner, vehicleIndex('quarter_horse'));
assert.equal(world.registry.liveVehicle(vin)?.calledBy, owner.id);
assert.equal([...world.vehicles.values()].filter(h => h.vin === vin).length, 1);
assert.equal(horse.stable, undefined);
console.log('Reload, whistle, tack and remote phone recall passed');

// Player boarding takes priority even after the herd has filled every empty bay.
stand();
at(21);
for (let n = 1; n <= 10; n++) {
  stand();
  const next = spawnVehicle(w, v.type, barn.room.x, barn.room.y, 0, -1, { owner: 'player:' + rider.ownerKey });
  rider.mount = next.id;
  if (n < 10) {
    assert.equal(board(), null);
    assert.equal(barn.stalls[n].ownerHorse?.vin, next.vin);
  } else {
    assert.equal(board(), 'Every stall here is taken.');
    assert.equal(w.registry.liveVehicle(next.vin), next);
  }
}
at(22);
assert.equal(new Set(barn.stalls.map(s => s.ownerHorse?.vin)).size, 10);
assert.ok(barn.stalls.every(s => s.ownerHorse && !s.overnight));
console.log('Full barn, player priority and separate stall assignments passed');
