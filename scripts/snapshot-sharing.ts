import { processPlayers } from '../src/server/game/systems/players';
import { resolveContacts } from '../src/server/game/systems/contacts';
import { PED_RADIUS } from '../src/shared/sim/physics';
import { PF } from '../src/shared/protocol';
// A broadcast can share entity rows without sharing what each player knows.
import assert from 'node:assert/strict';
import { Room } from '../src/server/room';
import { buildSnapshot, SnapshotRows } from '../src/server/game/systems/snapshot';
import { occupantDelta } from '../src/server/game/systems/occupants';
import { spawnVehicle, spawnPed, seatPed } from '../src/server/game/factory';
import { vehicleIndex, pedIndex } from '../src/shared/packs';
import { damageLevels, packedDamage } from '../src/server/game/combat/damage';

const room = new Room('ROWS', 1337);
room.stop();
const join = (name: string) => {
  const p = room.join(name, { send() {}, close() {} });
  if (typeof p === 'string') throw Error(p);
  return p;
};
const a = join('first'), b = join('second'), w = room.world;
room.stop();
const center = w.peds.get(a.pid)!.body;
const observer = w.peds.get(b.pid)!;
Object.assign(w.peds.get(b.pid)!.body, { x: center.x, y: center.y });
const car = spawnVehicle(w, vehicleIndex('sedan'), center.x + 6, center.y, 0);
const walker = spawnPed(w, pedIndex('civilian'), center.x, center.y + 4);
w.rebuildHashes();
for (const f of [0, 0.06, 0.18, 0.35, 1]) {
  car.dents[2] = car.spec.hp * f;
  assert.equal(packedDamage(car), damageLevels(car).reduce((n, d, i) => n | (d << (2 + i * 2)), 0));
}
const shared = new SnapshotRows();
buildSnapshot(w, a, shared);
buildSnapshot(w, b, shared);
for (const id of [car.id, walker.id]) {
  assert(a.sent.has(id));
  assert.equal(a.sent.get(id), b.sent.get(id));
}
const prior = a.sent.get(car.id)!;
buildSnapshot(w, a, new SnapshotRows());
assert.equal(a.sent.get(car.id), prior, 'stationary car reuses the unchanged wire row');
car.siren = !car.siren;
buildSnapshot(w, b, new SnapshotRows());
assert.notEqual(b.sent.get(car.id)![7], prior[7], 'stationary flag changes still reach clients');
car.body.x += 2;
buildSnapshot(w, b, new SnapshotRows());
assert.notEqual(prior[3], b.sent.get(car.id)![3]);
assert.equal(a.sent.get(car.id), prior);
a.sentOcc = undefined;
const empty = [car.id], seated = [car.id, walker.id, walker.arch, 0];
assert.deepEqual(occupantDelta(a, [empty], false), []);
assert.deepEqual(occupantDelta(a, [seated], false), [seated]);
assert.deepEqual(occupantDelta(a, [seated.slice()], false), []);
assert.deepEqual(occupantDelta(a, [seated], true), [seated]);
assert.deepEqual(occupantDelta(a, [empty], false), [empty]);
console.log('Shared visible rows, independent deltas, seat changes and vehicle damage passed.');

// Drive a real player through the outer edge of the bumper. The final overlap
// points sideways, so using only that normal used to give zero impact speed.
const driver = w.peds.get(a.pid)!;
w.vehicles.clear();
w.peds.clear();
w.peds.set(driver.id, driver);
w.peds.set(observer.id, observer); Object.assign(observer.body, { x: 396.53, y: 1240 });
w.vehicles.set(car.id, car);
seatPed(w, driver, car, 0);
const x = 396.53, y = 1233.65;
const testPass = (offset: number, speed: number, jumping = false) => {
  w.time += 1;
  Object.assign(car.body, { x, y, angle: 0, vx: speed, vy: 0, av: 0 });
  const p = spawnPed(w, pedIndex('civilian'), x + car.spec.length / 2 + PED_RADIUS + 0.05, y + offset);
  if (jumping) p.jumpT = 0.3;
  a.queue.push([Math.round(w.time * 30), 0, 0, 0, 0, 0, 0, -1]);
  processPlayers(w, 1 / 30);
  w.rebuildHashes();
  resolveContacts(w);
  w.peds.delete(p.id);
  return p;
};
const edge = car.spec.width / 2;
for (const p of [testPass(edge + PED_RADIUS + 0.05, 26), testPass(0, -12), testPass(0, 0), testPass(0, 26, true)]) {
  assert.equal(p.hp, p.spec.hp);
  assert.equal(p.down, 0);
}
const hit = testPass(edge - 0.04, 26);
assert(hit.hp < hit.spec.hp && hit.down > 0);
assert.equal(hit.lastHitBy, driver.id);
w.peds.set(hit.id, hit);
Object.assign(center, { x, y });
w.rebuildHashes();
const afterImpact = new SnapshotRows();
for (const pl of [a, b]) {
  buildSnapshot(w, pl, afterImpact);
  assert(pl.sent.get(hit.id)![6] & (PF.down | PF.dead));
}
console.log('Bumper impact, driver credit, near misses, jumping and replicated impact passed.');
