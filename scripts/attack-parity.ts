// Held actions, melee obstruction, elevation-aware blast/fire and wire state through a real Room.
import assert from 'node:assert/strict';
import { attackFixture } from './combat/attackFixture';
import { WEAPONS, VEHICLES, UNARMED, weaponIndex } from '../src/shared/packs';
import { giveWeapon, spawnVehicle } from '../src/server/game/factory';
import { readyThrow, lobStart } from '../src/server/game/combat/throwing';
import { tryFire } from '../src/server/game/combat/fire';
import { melee, stepSwing } from '../src/server/game/combat/melee';
import { meleeClear } from '../src/server/game/combat/meleeContact';
import { explode, spawnFire } from '../src/server/game/combat/damage';
import { updateProjectiles, updateFires } from '../src/server/game/systems/projectiles';
import { buildSnapshot } from '../src/server/game/systems/snapshot';
import { readDamage, DAMAGE } from '../src/shared/combatEvents';
import { FX, EK } from '../src/shared/protocol';
const { w, pl, me, mark, x, y, reset, cover } = await attackFixture('attack-parity');
let groups = 0;
function check(name: string, fn: () => void) { reset(); fn(); console.log(`PASS ${name}`); groups++; }
const grenade = weaponIndex('grenade'), bat = weaponIndex('bat'), fists = UNARMED, molotov = weaponIndex('molotov');
const arm = (wi: number) => { me.wi = wi === UNARMED ? 0 : giveWeapon(me, wi, 999); me.weapons[me.wi].clip = 10; };
const runSwing = () => { me.trigger = false; for (let i = 0; i < 45; i++) { w.time += 1 / 30; stepSwing(w, me); } };
check('accepted cook and remaining fuse replicate; rejected/equipping/dead requests cannot begin cooking', () => {
  arm(grenade); me.trigger = true;
  assert.equal(readyThrow(w, me, false, WEAPONS[grenade]), null); assert.ok(me.cook);
  w.time += .75;
  const snap = buildSnapshot(w, pl); assert.equal(snap.t, 's'); if (snap.t !== 's') throw new Error('snapshot'); assert.equal(snap.you.cook?.[0], me.wi); assert.ok(Math.abs(snap.you.cook![1] - .75) < 1e-7);
  me.trigger = false;
  assert.ok(Math.abs(readyThrow(w, me, true, WEAPONS[grenade])! - .75) < 1e-7); assert.equal(me.cook, undefined);
  const lob = lobStart(w, me, 0, 0, 0, WEAPONS[grenade], .75); assert.ok(Math.abs(lob.fuse - 3.25) < 1e-7);
  me.trigger = true; me.dead = true; readyThrow(w, me, false, WEAPONS[grenade]); assert.equal(me.cook, undefined);
  me.dead = false; me.fireCd = .5; readyThrow(w, me, false, WEAPONS[grenade]); assert.equal(me.cook, undefined);
  me.fireCd = 0; me.weaponAction = {} as never; readyThrow(w, me, false, WEAPONS[grenade]); assert.equal(me.cook, undefined);
});
check('same-slot throwable replacement and vehicle entry cancel cook rather than transferring the fuse', () => {
  arm(grenade); me.trigger = true; readyThrow(w, me, false, WEAPONS[grenade]); assert.ok(me.cook);
  me.weapons[me.wi] = { ...me.weapons[me.wi] };
  readyThrow(w, me, true, WEAPONS[grenade]); assert.equal(me.cook, undefined);
  readyThrow(w, me, false, WEAPONS[grenade]); assert.ok(me.cook);
  me.vehicle = 987; readyThrow(w, me, true, WEAPONS[grenade]); assert.equal(me.cook, undefined);
});
check('holding past the fuse consumes one grenade and detonates exactly once at the lowered hand', () => {
  arm(grenade); me.crouchAmount = 1; me.coverSide = .4; me.coverHug = .5;
  const before = me.weapons[me.wi].clip + me.weapons[me.wi].ammo;
  me.trigger = true; tryFire(w, me); assert.equal(w.projectiles.size, 0); assert.ok(me.cook);
  w.time += 4; tryFire(w, me); assert.equal(w.projectiles.size, 1);
  const pr = [...w.projectiles.values()][0]; assert.ok(pr.z < 1 && pr.fuse === 0); assert.equal(pr.vx, 0);
  updateProjectiles(w, 1 / 30); updateProjectiles(w, 1 / 30);
  assert.equal(w.projectiles.size, 0); assert.equal(w.fx.filter(e => e[0] === FX.Boom).length, 1);
  assert.equal(me.weapons[me.wi].clip + me.weapons[me.wi].ammo, before - 1);
  me.down = 0; me.fireCd = 0; tryFire(w, me); assert.equal(me.cook, undefined, 'held input does not cook another automatically');
});
check('mounted projectile barrels cannot originate on the far side of an external wall', () => {
  const vi = VEHICLES.findIndex(v => v.weapons?.some(id => WEAPONS[weaponIndex(id)].kind === 'projectile'));
  assert.ok(vi >= 0, 'a real mounted projectile weapon is available');
  const car = spawnVehicle(w, vi, x, y, 0);
  car.vw = car.spec.weapons!.findIndex(id => WEAPONS[weaponIndex(id)].kind === 'projectile');
  car.turret = 0; car.seats[0] = me.id; me.vehicle = car.id; me.seat = 0;
  const wallX = x + car.spec.length * .2;
  cover([{ x0: wallX, x1: wallX + .05, y0: y - 5, y1: y + 5, h: 10 }]);
  w.rebuildHashes(); me.trigger = true; me.triggerPrev = false; tryFire(w, me);
  assert.equal(w.projectiles.size, 1);
  const pr = [...w.projectiles.values()][0];
  assert.ok(pr.x < wallX && pr.x >= x, 'launch stays on the near side');
  assert.equal(pr.launchVehicle, car.id, 'original source vehicle is captured');
});
check('melee reaches crouched and leaned volumes but never a different floor or intervening wall', () => {
  arm(bat); mark.body.x = x + 1.25;
  for (const crouch of [0, .5, 1]) {
    Object.assign(mark, { hp: 1000, down: 0, stagger: 0, crouchAmount: crouch, coverSide: .45 });
    Object.assign(me, { crouchAmount: 1 - crouch, aim: Math.atan2(.45, 1.25) });
    w.rebuildHashes(); assert.ok(meleeClear(w, me, mark));
    melee(w, me, WEAPONS[bat], me.aim, bat); runSwing(); assert.ok(mark.hp < 1000);
    const hits = w.fx.filter(e => e[0] === FX.Hit && e[2] === mark.id); assert.ok(hits.length); w.fx.length = 0;
  }
  mark.body.alt = 3; assert.equal(meleeClear(w, me, mark), false);
  mark.body.alt = 0; cover([{ x0: x + .6, x1: x + .65, y0: y - 3, y1: y + 3, h: 5 }]);
  mark.hp = 1000; mark.down = 0; melee(w, me, WEAPONS[bat], me.aim, bat); runSwing(); assert.equal(mark.hp, 1000);
});
check('vehicle bodywork blocks melee; replacing the held weapon or entering a vehicle cancels swings', () => {
  arm(bat); mark.body.x = x + 1.25;
  spawnVehicle(w, VEHICLES.findIndex(v => v.movement === 'wheels' && v.seats > 1 && !v.trailer), x + .75, y, Math.PI / 2);
  w.rebuildHashes(); assert.equal(meleeClear(w, me, mark), false);
  melee(w, me, WEAPONS[bat], 0, bat); runSwing(); assert.equal(mark.hp, 1000);
  w.vehicles.clear(); w.rebuildHashes();
  for (const reason of ['replacement', 'vehicle']) {
    melee(w, me, WEAPONS[bat], 0, bat); assert.ok(me.swing);
    if (reason === 'replacement') me.weapons[me.wi] = { ...me.weapons[me.wi] }; else me.vehicle = 998;
    assert.equal(stepSwing(w, me), false); assert.equal(me.swing, undefined); assert.equal(mark.hp, 1000);
    me.vehicle = 0;
  }
});
check('stomps cannot bypass a wall or floor although a clear downed target is stomped', () => {
  arm(fists); mark.body.x = x + .85; mark.down = 1; w.rebuildHashes();
  cover([{ x0: x + .3, x1: x + .35, y0: y - 3, y1: y + 3, h: 3 }]);
  melee(w, me, WEAPONS[fists], 0, fists); assert.ok(!w.fx.some(e => e[0] === FX.Stomp)); assert.equal(mark.hp, 1000);
  cover(); me.swing = undefined; mark.body.alt = 3;
  melee(w, me, WEAPONS[fists], 0, fists); assert.ok(!w.fx.some(e => e[0] === FX.Stomp));
  me.swing = undefined; mark.body.alt = 0; melee(w, me, WEAPONS[fists], 0, fists);
  assert.ok(w.fx.some(e => e[0] === FX.Stomp)); assert.ok(mark.hp < 1000);
});
check('projectile blasts respect roof separation, 3D distance, walls and actual weapon attribution', () => {
  mark.body.x = x + 2; w.rebuildHashes();
  cover([{ x0: x - 3, x1: x + 5, y0: y - 3, y1: y + 3, z0: 2, h: 2.2 }]);
  explode(w, x, y, 7, 100, me.id, 0, undefined, { z: 2.25, weapon: grenade }); assert.equal(mark.hp, 1000, 'roof shields room below');
  cover(); w.fx.length = 0; explode(w, x, y, 7, 100, me.id, 0, undefined, { z: 2.25, weapon: grenade }); assert.ok(mark.hp < 1000);
  const report = w.fx.map(readDamage).find(d => d?.on === mark.id)!;
  assert.equal(report.weapon, grenade); assert.equal(report.kind, DAMAGE.blast); assert.equal(report.by, me.id);
  mark.hp = 1000; explode(w, x, y, 7, 100, me.id, 0, undefined, { z: 12, weapon: grenade }); assert.equal(mark.hp, 1000);
  cover([{ x0: x + .7, x1: x + .75, y0: y - 4, y1: y + 4, h: 5 }]);
  explode(w, x, y, 7, 100, me.id, 0, undefined, { z: 1, weapon: grenade }); assert.equal(mark.hp, 1000);
});
check('elevated fire is replicated at its surface and cannot burn targets below, through walls, or protected players', () => {
  mark.body.x = x + 2; w.rebuildHashes(); spawnFire(w, x + 1, y, 3, 8, me.id, 3);
  const snap = buildSnapshot(w, pl); assert.equal(snap.t, 's'); if (snap.t !== 's') throw new Error('snapshot'); assert.ok(snap.e.some(e => e[1] === EK.Fire && e[5] === 3));
  w.time = 10.25; updateFires(w, .25); assert.equal(mark.hp, 1000); assert.equal(mark.burning, 0);
  w.fires.clear(); spawnFire(w, x + 1, y, 3, 8, me.id);
  cover([{ x0: x + 1.4, x1: x + 1.45, y0: y - 4, y1: y + 4, h: 5 }]);
  w.time += .25; updateFires(w, .25); assert.equal(mark.hp, 1000); assert.equal(mark.burning, 0);
  cover(); w.time += .25; updateFires(w, .25); assert.ok(mark.hp < 1000 && mark.burning > 0);
  assert.equal(me.hp, 1000); assert.equal(me.burning, 0, 'god protection prevents ignition');
});
check('molotov contact deposits fire at supported roof height, without leaking through the roof', () => {
  cover([{ x0: x - 6, x1: x + 6, y0: y - 6, y1: y + 6, z0: 2, h: 2.2 }]);
  const id = w.id(); w.projectiles.set(id, { id, kind: 'proj', owner: me.id, weapon: molotov, x, y, z: 3, vx: 0, vy: 0, vz: -40, angle: 0, life: 8, fuse: 0, launchVehicle: 0 });
  updateProjectiles(w, 1 / 30); assert.equal(w.projectiles.size, 0); assert.ok(w.fires.size > 0);
  for (const f of w.fires.values()) assert.ok(Math.abs(f.z! - 2.21) < .02);
  mark.body.x = x + 1; w.rebuildHashes(); w.time = 10.25; updateFires(w, .25); assert.equal(mark.hp, 1000); assert.equal(mark.burning, 0);
});
console.log(`${groups} attack integration groups passed`);
