// Reload identity, transfer boundaries, cancellation, equip gating and ammunition conservation.
export {};
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-actions-')); process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, WEAPONS, ITEMS, VEHICLES, weaponIndex } = await import('../src/shared/packs');
const { giveWeapon, seatPed, spawnVehicle, unseatPed } = await import('../src/server/game/factory');
const { beginReload, cancelWeaponAction, equipWeapon, interruptReload, actionWire } = await import('../src/server/game/combat/weaponActions');
const { tickWeapon, tryFire } = await import('../src/server/game/combat/fire');
const { reloadClock, advanceAction, ACTION, equipTime } = await import('../src/shared/sim/weaponAction');
const { buildSnapshot } = await import('../src/server/game/systems/snapshot');
const { Rng } = await import('../src/shared/rng');
const room = new Room('ACT3', RULES.citySeed); room.stop();
const pl = room.join('Action tester', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl); room.stop();
const w = room.world, p = w.peds.get(pl.pid)!; pl.god = true;
const pi = weaponIndex('pistol'), ri = weaponIndex('rifle');
let count = 0;
function check(name: string, run: () => void): void { reset(); run(); count++; console.log('PASS ' + name); }
function reset(): void {
  if (p.vehicle) unseatPed(w, p);
  cancelWeaponAction(p); p.weaponSeen = undefined; p.weapons = []; p.wi = giveWeapon(p, pi, 100);
  p.weapons[p.wi].parts = undefined; p.weapons[p.wi].clip = 5; p.weapons[p.wi].ammo = 30;
  p.dead = false; p.down = 0; p.stagger = 0; p.fireCd = 0; p.trigger = false; p.triggerPrev = false; p.swing = undefined;
}
const held = () => p.weapons[p.wi];
const action = () => p.weaponAction!;
check('shared clock crosses load once, rejects invalid dt, and handles a long final tick', () => {
  const a = reloadClock(WEAPONS[pi]);
  assert.deepEqual(advanceAction(a, NaN), { load: false, done: false }); assert.equal(a.elapsed, 0);
  advanceAction(a, -1); assert.equal(a.elapsed, 0);
  assert.equal(advanceAction(a, a.loadAt - .001).load, false);
  assert.equal(advanceAction(a, .001).load, true);
  assert.equal(advanceAction(a, 100).done, true); assert.equal(advanceAction(a, 100).load, false);
});
check('reload moves rounds at its load point, exposes settling, and conserves total ammo', () => {
  assert.ok(beginReload(p)); const a = p.weaponAction!, total = held().clip + held().ammo;
  tickWeapon(p, a.loadAt - .001); assert.equal(held().clip, 5);
  tickWeapon(p, .001); assert.equal(held().clip, 15); assert.equal(held().ammo, 20);
  assert.equal(actionWire(p)?.[0], ACTION.settle); assert.equal((() => { const s = buildSnapshot(w, pl); return s.t === 's' ? s.you.wa?.[0] : undefined; })(), ACTION.settle);
  assert.equal(held().clip + held().ammo, total);
  p.trigger = true; tryFire(w, p); assert.equal(held().clip, 15, 'cannot fire during settling');
  tickWeapon(p, 10); assert.equal(p.reloadT, 0); assert.equal(p.weaponAction, undefined);
  assert.equal(held().clip + held().ammo, total);
});
check('new trigger press cancels only before load with rounds still present', () => {
  beginReload(p); tickWeapon(p, .1); interruptReload(p, false); assert.ok(p.weaponAction);
  interruptReload(p, true); assert.equal(p.weaponAction, undefined); assert.equal(held().clip, 5); assert.equal(held().ammo, 30);
  held().clip = 0; beginReload(p); interruptReload(p, true); assert.ok(p.weaponAction, 'empty reload cannot be canceled by fire');
  tickWeapon(p, action().loadAt); interruptReload(p, true); assert.equal(actionWire(p)?.[0], ACTION.settle);
});
check('actual trigger cancellation fires one remaining round without inventing ammunition', () => {
  beginReload(p); tickWeapon(p, .1); p.trigger = true; tryFire(w, p);
  assert.equal(held().clip, 4); assert.equal(held().ammo, 30); assert.equal(p.reloadT, 0);
});
check('switch before load leaves both magazines unchanged; after load keeps the inserted rounds', () => {
  const original = held(), slot = giveWeapon(p, ri, 80), other = p.weapons[slot];
  beginReload(p); tickWeapon(p, .1); const second = other.clip + other.ammo;
  equipWeapon(p, slot); tickWeapon(p, 10); assert.equal(original.clip, 5); assert.equal(other.clip + other.ammo, second);
  equipWeapon(p, p.weapons.findIndex(h => h.w === pi)); tickWeapon(p, 10); beginReload(p); tickWeapon(p, action().loadAt);
  const after = original.clip + original.ammo; equipWeapon(p, slot); tickWeapon(p, 10);
  assert.equal(original.clip, 15); assert.equal(original.clip + original.ammo, after);
});
check('switching after transfer cannot erase the committed chambering time', () => {
  const sidearm = held(), slot = giveWeapon(p, ri, 80); equipWeapon(p, slot); tickWeapon(p, 10);
  held().clip = 1; held().ammo = 100; beginReload(p); tickWeapon(p, action().loadAt);
  const remaining = p.reloadT; assert.ok(remaining > equipTime(WEAPONS[pi]));
  equipWeapon(p, p.weapons.indexOf(sidearm)); tickWeapon(p, .21); p.trigger = true; p.triggerPrev = false;
  const rounds = sidearm.clip; tryFire(w, p); assert.equal(sidearm.clip, rounds); assert.ok(p.fireCd > 0);
});
check('same-slot replacement and fitted-part changes cannot inherit a reload', () => {
  const old = held(); beginReload(p); p.weapons[p.wi] = { w: pi, clip: 1, ammo: 40 };
  tickWeapon(p, 10); assert.equal(old.clip, 5); assert.equal(held().clip, 1);
  cancelWeaponAction(p); beginReload(p);
  const part = ITEMS.findIndex(i => i.part?.mods.reload || i.part?.mods.clip); assert.ok(part >= 0);
  held().parts = [part]; tickWeapon(p, 10); assert.equal(held().clip, 1); assert.equal(p.weaponAction, undefined);
});
check('death, knockdown and stagger cancel before any transfer', () => {
  for (const flag of ['dead', 'down', 'stagger'] as const) {
    reset(); beginReload(p);
    if (flag === 'dead') p.dead = true; else p[flag] = 1;
    tickWeapon(p, 10); assert.equal(held().clip, 5); assert.equal(p.reloadT, 0);
  }
});
check('vehicle entry and exit cancel even when the same one-handed gun stays selected', () => {
  const s = VEHICLES.findIndex(v => v.movement === 'wheels' && v.seats >= 2 && !v.weapons);
  const v = spawnVehicle(w, s, p.body.x, p.body.y, 0);
  const h = held(); beginReload(p); seatPed(w, p, v, 0); tickWeapon(p, 10);
  assert.equal(held(), h); assert.equal(h.clip, 5); assert.equal(p.reloadT, 0);
  beginReload(p); unseatPed(w, p); tickWeapon(p, 10); assert.equal(h.clip, 5);
});
check('equip and repeated swaps cannot shorten an existing firing cooldown', () => {
  const slot = giveWeapon(p, ri, 80); p.fireCd = .9;
  equipWeapon(p, slot); assert.equal(p.fireCd, .9); assert.equal(actionWire(p)?.[0], ACTION.equip);
  tickWeapon(p, .05); equipWeapon(p, p.weapons.findIndex(h => h.w === pi)); assert.ok(p.fireCd >= .85 - 1e-9);
  assert.equal(equipTime(WEAPONS[pi]), .2); assert.equal(equipTime(WEAPONS[ri]), .3);
});
check('full magazines, empty reserves and thrown stacks do not start magazine reloads', () => {
  held().clip = WEAPONS[pi].clip; assert.equal(beginReload(p), false);
  held().clip = 0; held().ammo = 0; assert.equal(beginReload(p), false);
  p.wi = giveWeapon(p, weaponIndex('grenade'), 5); assert.equal(beginReload(p), false);
});
check('one thousand seeded cancel/switch/advance operations preserve every round', () => {
  const slot = giveWeapon(p, ri, 123), rng = new Rng(333);
  const total = () => p.weapons.reduce((n, h) => n + h.ammo + h.clip, 0), start = total();
  for (let i = 0; i < 1000; i++) {
    const op = rng.int(0, 3);
    if (op === 0) beginReload(p); else if (op === 1) equipWeapon(p, p.wi === slot ? p.weapons.findIndex(h => h.w === pi) : slot);
    else if (op === 2) interruptReload(p, true); else tickWeapon(p, rng.range(0, 3));
    assert.equal(total(), start); assert.ok(p.weapons.every(h => h.clip >= 0 && h.ammo >= 0));
  }
});
room.stop(); console.log(`${count} weapon-action groups passed`);
