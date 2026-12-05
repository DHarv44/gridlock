// Headless checks of the server side of the on-foot combat pass (C1): a player's spread opens with
// sustained fire and moving, and settles back (shared/sim/spreadBloom.ts, combat/fire.ts); a weapon
// just changed to isn't fired till it's up (systems/players.ts RAISE_S); kill notices keep a gang's
// name as written and say "a" or "an" (combat/damage.ts aPed); a gun dropped where you stand isn't
// picked straight back up (items/loot.ts leftWhereDropped). `npx tsx scripts/combat-feel.ts`
export {};
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-feel-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, weaponIndex } = await import('../src/shared/packs');
const { giveWeapon } = await import('../src/server/game/factory');
const { tickWeapon, tryFire } = await import('../src/server/game/combat/fire');
const { aPed } = await import('../src/server/game/combat/damage');
const { bloomSpread } = await import('../src/shared/sim/spreadBloom');
const { gunsIn } = await import('../src/server/game/items/gearGuns');
const { RAISE_S } = await import('../src/server/game/systems/players');
const { TICK_HZ } = await import('../src/shared/protocol');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('FEEL', RULES.citySeed);
room.stop();
const pl = room.join('Shooter', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, me = w.peds.get(pl.pid)!;
const rifle = weaponIndex('rifle'), pistol = weaponIndex('pistol');
me.wi = giveWeapon(me, rifle, 300);
const dt = 1 / TICK_HZ;

// 1. Sustained fire opens the spread; it settles back once you stop; moving opens it more.
me.aim = 0;
for (let t = 0; t < 1; t += dt) { me.trigger = true; tryFire(w, me); tickWeapon(me, dt); }
me.trigger = false;
const hot = me.bloom!.heat;
check(hot > 0.8, `a second of rifle fire heats the spread (${hot.toFixed(2)})`);
check(bloomSpread(me.bloom!, 0, me.spec.runSpeed) > 2, `hot, shots go ${bloomSpread(me.bloom!, 0, me.spec.runSpeed).toFixed(2)}x wider`);
for (let t = 0; t < 1; t += dt) tickWeapon(me, dt);
check(me.bloom!.heat === 0, 'a second after the last shot it has settled');
check(bloomSpread(me.bloom!, me.spec.runSpeed, me.spec.runSpeed) > 1.6 && bloomSpread(me.bloom!, 0, me.spec.runSpeed) === 1, 'running widens it, standing still not');

// 2. A weapon just changed to comes up before it fires.
const pi = giveWeapon(me, pistol, 60);
me.fireCd = 0; me.reloadT = 0;
pl.queue.push([1, 0, 0, 0, 0, 0, 1, pi]); // trigger held as the pistol is chosen
const clip = () => gunsIn(pl.gear).find((t) => t.h.w === pistol)!.h.clip;
const before = clip();
room.tick();
check(me.wi === pi && clip() === before, 'chosen with the trigger held: not fired at once');
for (let i = 0; i < Math.ceil(RAISE_S * TICK_HZ) + 2; i++) { pl.queue.push([2 + i, 0, 0, 0, 0, 0, i % 2, -1]); room.tick(); }
check(clip() < before, `fired once it's up (${RAISE_S} s)`);

// 3. Kill notices: a gang's name as written, "a" or "an".
check(aPed('Varrio 22 soldier') === 'a Varrio 22 soldier', aPed('Varrio 22 soldier'));
check(aPed('Argo 7 soldier') === 'an Argo 7 soldier', aPed('Argo 7 soldier'));
check(aPed('Police officer') === 'a police officer', aPed('Police officer'));
check(aPed('Executive') === 'an executive', aPed('Executive'));
check(aPed('SWAT') === 'a SWAT', aPed('SWAT'));

// 4. A gun dropped where you stand stays there till you've stepped off it.
const u = gunsIn(pl.gear).find((t) => t.h.w === pistol)!.u;
room.items.handle(pl, { t: 'item', op: 'drop', u });
const on = () => [...w.pickups.values()].some((p) => p.weapon === pistol && p.droppedBy === me.id);
const step = () => { room.econ.update(); room.items.update(); };
step(); step();
check(on() && !gunsIn(pl.gear).some((t) => t.h.w === pistol), 'dropped: it lies there, not picked straight back up');
const { x, y } = me.body;
me.body.x = x + 4; step();
me.body.x = x; step();
check(gunsIn(pl.gear).some((t) => t.h.w === pistol), 'stepped off it and back: picked up');

if (failures) { console.log(`${failures} failed`); process.exit(1); }
console.log('all passed');
