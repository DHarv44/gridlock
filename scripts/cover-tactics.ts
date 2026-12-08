// Actual tactical decisions and physical geometry; no full-city navigation/performance sign-off.
import assert from 'node:assert/strict';
import { attackFixture } from './combat/attackFixture';
import { coverNear, coverFree, usableCover } from '../src/server/game/ai/cover';
import { clearShot, hidesFrom, walkClear } from '../src/server/game/ai/coverGeometry';
import { gunfight, type Fight } from '../src/server/game/ai/combat';
import { updateNpcPeds } from '../src/server/game/systems/movement';
import { spawnPed, spawnVehicle } from '../src/server/game/factory';
import { attack, setTask } from '../src/server/game/ai/tasks';
import { weaponIndex, PEDS, vehicleIndex } from '../src/shared/packs';
import { poseOf } from '../src/server/game/combat/lean';
import type { Ped } from '../src/server/game/entities';
const f = await attackFixture('cover-tactics'), { w, me, mark, x, y, cover } = f;
const dt = 1 / 30, rifle = weaponIndex('rifle');
const archetype = PEDS.findIndex(p => p.behaviour === 'civilian' && !p.child && !p.rover);
let groups = 0;
const test = (name: string, fn: () => void) => { fn(); groups++; console.log(`PASS ${name}`); };
function reset() {
  f.reset(); for (const p of [...w.peds.values()]) if (p !== me && p !== mark) w.peds.delete(p.id);
  me.weapons = [{ w: rifle, ammo: 100, clip: 30 }]; me.wi = 0; w.time = 10; w.rebuildHashes();
}
function fighter(dx = 6, dy = 0) {
  const p = spawnPed(w, archetype, x + dx, y + dy, Math.PI);
  p.weapons = [{ w: rifle, ammo: 300, clip: 30 }]; p.wi = 0; p.weaponSeen = p.weapons[0]; p.aim = Math.PI;
  p.lastHitBy = 0; p.lastHitT = -100; setTask(p, 'attack', me.id); w.rebuildHashes(); return p;
}
// Keep the real weapon spec, including magazine and reload values, in every AI decision.
const { WEAPONS } = await import('../src/shared/packs');
function think(p: Ped) {
  gunfight(w, p, me, me.body, Math.hypot(p.body.x - me.body.x, p.body.y - me.body.y), true, 32, WEAPONS[rifle], dt);
}
const low = () => cover([{ x0: x + 3.7, x1: x + 4, y0: y - .6, y1: y + .6, h: 1.5 }]);
function sheltered(p: Ped): Fight {
  const c = coverNear(w, p, me.body, 32, 8); assert.ok(c, 'physical low cover with a reachable firing spot');
  return p.ai!.fight = { ready: 0, phase: 'gap', until: w.time + 1, side: 1, cover: c, coverAt: w.time + 3, checkAt: w.time + .5 };
}
test('head and shoulder exposure reject standing low cover but admit a real crouched shelter', () => {
  reset(); const p = fighter(); low();
  assert.equal(hidesFrom(w, p.body, me), false); assert.equal(hidesFrom(w, p.body, me, true), true);
  const c = coverNear(w, p, me.body, 32, 8)!; assert.ok(c?.crouch); assert.ok(usableCover(w, p, me, c));
  me.body.alt = 3; w.rebuildHashes(); assert.equal(hidesFrom(w, p.body, me, true), false, 'elevated attacker sees over low cover');
});
test('reachable slots are reserved by live fighters and released on death or task change', () => {
  reset(); const a = fighter(), b = fighter(7); low(); const c = sheltered(a).cover!;
  assert.equal(coverFree(w, b, c.hide, c.peek), false);
  a.dead = true; assert.equal(coverFree(w, b, c.hide, c.peek), true); a.dead = false;
  setTask(a, 'wander'); assert.equal(coverFree(w, b, c.hide, c.peek), true);
  assert.equal(walkClear(w, { x: x + 3, y }, { x: x + 5, y }), false, 'no path through the wall');
});
test('moving, burning and removed vehicles invalidate a cached cover reservation', () => {
  reset(); const p = fighter(); low(); const c = sheltered(p).cover!;
  const car = spawnVehicle(w, vehicleIndex('sedan'), x + 14, y + 4, 0); c.vehicle = car.id; w.rebuildHashes();
  assert.equal(usableCover(w, p, me, c), true);
  car.body.vx = 2; assert.equal(usableCover(w, p, me, c), false); car.body.vx = 0;
  car.burning = 1; assert.equal(usableCover(w, p, me, c), false); car.burning = -1;
  w.vehicles.delete(car.id); assert.equal(usableCover(w, p, me, c), false);
});
test('firing lanes use height and reject intervening same-faction bodies', () => {
  reset(); const p = fighter(14); assert.equal(clearShot(w, p.body, me.body, me, p), true);
  const ally = fighter(8); ally.faction = p.faction;
  assert.equal(clearShot(w, p.body, me.body, me, p), false);
  ally.body.y += 3; w.rebuildHashes(); assert.equal(clearShot(w, p.body, me.body, me, p), true);
  cover([{ x0: x + 9, x1: x + 9.2, y0: y - 3, y1: y + 3, z0: 2, h: 2.8 }]);
  me.body.alt = 3; w.rebuildHashes(); assert.equal(clearShot(w, p.body, me.body, me, p), false, 'raised beam intersects rising shot');
});
test('reload withdraws from the firing turn and reaches a replicated crouched stance', () => {
  reset(); const p = fighter(); low(); const fight = sheltered(p); p.weapons[0].clip = 2;
  for (let i = 0; i < 10; i++) { think(p); updateNpcPeds(w, dt); w.time += dt; w.rebuildHashes(); }
  assert.equal(fight.phase, 'gap'); assert.equal(p.trigger, false); assert.ok(p.reloadT > 0);
  assert.ok(p.crouched); assert.equal(poseOf(p).crouch, 1); assert.equal(p.weapons[0].clip, 2, 'no invented early reload transfer');
  setTask(p, 'wander');
  for (let i = 0; i < 8; i++) { updateNpcPeds(w, dt); w.time += dt; }
  assert.equal(p.crouched, false); assert.equal(p.coverCrouch, false);
});
test('recent real damage interrupts a peek, then the fighter can re-emerge after recovery', () => {
  reset(); const p = fighter(); low(); const fight = sheltered(p);
  fight.phase = 'burst'; fight.until = w.time + 2; p.lastHitBy = me.id; p.lastHitT = w.time;
  think(p); assert.equal(fight.phase, 'gap'); assert.ok(fight.retreatUntil! > w.time); assert.equal(p.trigger, false);
  let hid = false, fired = false;
  for (let i = 0; i < 180; i++) {
    think(p); hid ||= !!p.crouched; fired ||= p.trigger;
    updateNpcPeds(w, dt); w.time += dt; w.rebuildHashes();
  }
  assert.ok(hid, 'physically crouched behind cover'); assert.ok(fired, 'not permanently pinned by an old hit');
});
test('flanking or removing cover invalidates the old hide instead of treating it as invulnerable', () => {
  reset(); const p = fighter(); low(); const fight = sheltered(p);
  cover(); assert.equal(usableCover(w, p, me, fight.cover!), false);
  fight.checkAt = 0; think(p); assert.equal(fight.cover, null);
  low(); const c = coverNear(w, p, me.body, 32, 8)!; assert.ok(c);
  me.body.y += 8; w.rebuildHashes(); assert.equal(usableCover(w, p, me, c), false);
});
test('the real attack task acquires shelter even when its initial torso sight line is blocked', () => {
  reset(); const p = fighter(); low();
  let tucked = false, shots = false;
  for (let i = 0; i < 300; i++) {
    attack(w, p, dt); updateNpcPeds(w, dt); w.time += dt; w.rebuildHashes();
    tucked ||= !!p.crouched; shots ||= p.weapons[0].clip < 30;
  }
  assert.ok(tucked, 'not just a direct gunfight() fixture'); assert.ok(shots, 'a real accepted discharge clears the cover');
});
console.log(`${groups} cover tactic groups passed`);
