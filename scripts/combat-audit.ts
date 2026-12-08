// Integrated reproductions of the December combat audit against the server's normal inputs.
import assert from 'node:assert/strict';
import { attackFixture } from './combat/attackFixture';
import { BTN } from '../src/shared/protocol';
import { RULES, VEHICLES, WEAPONS, pedIndex, vehicleIndex, weaponIndex } from '../src/shared/packs';
import { readDamage } from '../src/shared/combatEvents';
import { giveWeapon, seatPed, spawnPed, spawnVehicle } from '../src/server/game/factory';
import { processPlayers } from '../src/server/game/systems/players';
import { resolveContacts } from '../src/server/game/systems/contacts';
import { helpUp } from '../src/server/game/systems/revive';
import { updateFires } from '../src/server/game/systems/projectiles';
import { damagePed, explode, wreckVehicle } from '../src/server/game/combat/damage';
import { tryFire } from '../src/server/game/combat/fire';
import { arrest } from '../src/server/game/ai/arrest';
import { setTask } from '../src/server/game/ai/tasks';
import { arm } from '../src/server/game/items/gearGuns';

const { w, me, pl, mark, x, y, reset, cover } = await attackFixture('combat-audit');
let seq = 0;
const dt = 1 / 30;
function step(buttons?: number) {
  if (buttons !== undefined) pl.queue.push([++seq, 0, 0, 1, 0, 0, buttons, -1]);
  w.time += dt; processPlayers(w, dt);
}
const grenade = weaponIndex('grenade');
me.wi = giveWeapon(me, grenade, 1);
const stack = me.weapons[me.wi];
step(BTN.fire); step(0);
assert.equal(w.projectiles.size, 1); assert.equal(stack.clip + stack.ammo, 0);
me.wi = giveWeapon(me, grenade, 5, true);
assert.deepEqual([stack.clip, stack.ammo], [1, 4]);
stack.clip = 0; stack.ammo = 5; arm(pl.gear, me);
assert.deepEqual([stack.clip, stack.ammo], [1, 4], 'old inventory stacks ready one item');
for (let i = 0; i < 45; i++) step(BTN.crouch);
step(BTN.crouch | BTN.fire);
for (let i = 0; i < 16; i++) step();
assert.equal(w.projectiles.size, 1); assert.ok(me.cook); assert.equal(me.crouchAmount, 1);
step(0); assert.equal(w.projectiles.size, 2);
for (let i = 0; i < 45; i++) step(0);
step(BTN.fire);
for (let i = 0; i < 150; i++) step();
assert.equal(w.projectiles.size, 3);
const expired = [...w.projectiles.values()].at(-1)!;
assert.equal(expired.fuse, 0); assert.equal(expired.vx, 0);
step(BTN.fire); assert.ok(!me.cook, 'holding through a stall never primes a second grenade');

reset();
const carType = vehicleIndex('sedan');
const car = spawnVehicle(w, carType, x, y, 0);
mark.body.x = x + car.spec.length / 2 + 0.1; mark.body.alt = 10;
car.body.vx = 20; w.rebuildHashes(); resolveContacts(w);
assert.equal(mark.hp, 1000); assert.equal(mark.down, 0);
mark.body.alt = 0; resolveContacts(w); assert.ok(mark.hp < 1000);
reset();
mark.body.x = x + 2; mark.body.alt = 30;
const nearby = spawnVehicle(w, carType, x + 4, y, 0);
const wreck = spawnVehicle(w, carType, x, y, 0);
w.rebuildHashes(); wreckVehicle(w, wreck);
assert.equal(mark.hp, 1000); assert.ok(nearby.hp < nearby.spec.hp);

reset();
me.wi = giveWeapon(me, weaponIndex('flamethrower'), 200); me.trigger = true;
me.aimPitch = 0;
mark.body.x = x + 5; mark.body.alt = 30; w.rebuildHashes(); tryFire(w, me);
assert.equal(mark.hp, 1000); assert.equal(mark.burning, 0);
mark.body.alt = 3; me.aimPitch = -0.5; me.fireCd = 0; tryFire(w, me);
assert.ok(mark.burning > 0);
const bystander = spawnPed(w, pedIndex('civilian'), x + 8, y, 0, false);
damagePed(w, mark, 1, bystander.id); w.fx.length = 0; updateFires(w, dt);
assert.equal(w.fx.map(readDamage).find(d => d?.on === mark.id)?.by, me.id);

reset();
mark.dead = true; mark.hp = 0; mark.body.x = x + 1.2; mark.body.alt = 10;
w.rebuildHashes(); pl.actHeld = true;
function holdRescue() { for (let i = 0; i < Math.ceil(RULES.revive.hold / dt) + 2; i++) { w.time += dt; helpUp(w, pl, me, dt); } }
holdRescue(); assert.ok(mark.dead);
mark.body.alt = 0; cover([{ x0: x + .6, x1: x + .8, y0: y - 2, y1: y + 2, h: 3 }]);
holdRescue(); assert.ok(mark.dead);
cover(); holdRescue(); assert.ok(!mark.dead); assert.equal(mark.hp, mark.spec.hp * RULES.revive.hp);

reset();
const cop = spawnPed(w, pedIndex('cop'), x + 12, y, 0);
setTask(cop, 'arrest', me.id); pl.wanted = 1; pl.lethal = false;
me.wi = giveWeapon(me, weaponIndex('pistol'), 30); me.aimHeld = true;
me.aim = Math.PI; arrest(w, cop, dt); assert.equal(cop.ai!.task, 'arrest');
me.aim = 0; cover([{ x0: x + 4, x1: x + 5, y0: y - 3, y1: y + 3, h: 4 }]);
arrest(w, cop, dt); assert.equal(cop.ai!.task, 'arrest');
cover(); arrest(w, cop, dt); assert.equal(cop.ai!.task, 'attack');

reset();
const gunship = spawnVehicle(w, VEHICLES.findIndex(s => s.weapons?.includes('heli_rockets')), x, y + 15, 0);
seatPed(w, me, gunship, 0); gunship.vw = gunship.spec.weapons!.indexOf('heli_rockets');
gunship.body.alt = me.body.alt = 30; me.trigger = true;
w.rebuildHashes(); tryFire(w, me);
const rocket = [...w.projectiles.values()][0]; assert.ok(rocket.vz < 0);
assert.ok(Math.abs(rocket.z * rocket.vx / -rocket.vz - WEAPONS[rocket.weapon].range * .6) < .01);

const partner = { ...pl, id: pl.id + 1, pid: mark.id, god: false };
mark.player = partner; w.players.set(partner.id, partner);
for (const allow of [false, true]) {
  reset(); w.settings.friendlyFire = allow;
  mark.body.x = x + 1; w.rebuildHashes();
  explode(w, x, y, 7, 50, me.id, 0, undefined, { z: 1, weapon: grenade });
  assert.equal(mark.down > 0, allow); assert.equal(mark.hp < 1000, allow);
  reset(); me.wi = 0; mark.body.x = x + .7; w.rebuildHashes();
  me.trigger = true; tryFire(w, me); me.trigger = false;
  for (let i = 0; i < 25; i++) { w.time += dt; tryFire(w, me); }
  assert.equal((mark.stagger ?? 0) > 0, allow); assert.equal(mark.hp < 1000, allow);
  reset();
  const a = spawnVehicle(w, carType, x, y, 0), b = spawnVehicle(w, carType, x + a.spec.length - .2, y, 0);
  seatPed(w, me, a, 0); seatPed(w, mark, b, 0); a.body.vx = 30;
  w.rebuildHashes(); resolveContacts(w);
  assert.equal(mark.hp < 1000, allow); assert.equal(b.hp < b.spec.hp, allow);
}
console.log('PASS combat audit scenarios');
