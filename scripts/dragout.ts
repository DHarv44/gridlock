// Headless check that a cop on foot pulls a wanted player out of a stopped car and cuffs them, but
// can't get into a tank, and can't grab a car that's moving; a cop out to kill you still drags you
// out, and so does a civilian you've angered, who then lays into you. `npx tsx scripts/dragout.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-dragout-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, pedIndex, vehicleIndex } = await import('../src/shared/packs');
const { Mode } = await import('../src/shared/protocol');
const { removeVehicle, seatPed, spawnPed, spawnVehicle, unseatPed } = await import('../src/server/game/factory');
const { setTask } = await import('../src/server/game/ai/tasks');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('DRAG', RULES.citySeed);
room.stop();
const joined = room.join('Suspect', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const node = w.city.nodes[Math.floor(w.city.nodes.length / 3)];

/** The suspect in a fresh `type` at the junction, wanted, with a cop (or `arch`) on foot a few
 *  meters off, arresting them (or `task`). */
function scene(type: string, arch = 'cop', task: 'arrest' | 'attack' = 'arrest') {
  for (const p of [...w.peds.values()]) if (!p.player) w.peds.delete(p.id);
  if (me.vehicle) unseatPed(w, me, false);
  for (const v of [...w.vehicles.values()]) removeVehicle(w, v); // the last scene's car out of the way
  pl.mode = Mode.Foot; me.dead = false; me.hp = me.spec.hp; me.down = 0;
  const car = spawnVehicle(w, vehicleIndex(type), node.x, node.y, 0);
  me.body.x = node.x; me.body.y = node.y;
  seatPed(w, me, car, 0);
  const cop = spawnPed(w, pedIndex(arch), node.x, node.y + 6, 0);
  setTask(cop, task, me.id);
  w.rebuildHashes();
  return { car, cop };
}
/** Ticks up to `s` seconds, the suspect wanted (`lethal`ly) and doing nothing (or `drive`ing). */
let lethal = false;
function run(s: number, until: () => boolean, drive = false): number {
  for (let t = 0; t < s * 30; t++) {
    pl.wanted = Math.max(pl.wanted, 1); pl.heat = Math.max(pl.heat, 30); pl.lethal = lethal;
    pl.queue.push([0, 0, 0, drive ? 1 : 0, 0, me.aim, 0, -1]);
    room.tick();
    if (until()) return t / 30;
  }
  return -1;
}

// 1. Sat in a stopped sedan: dragged out, then busted.
let { car } = scene('sedan');
let t = run(10, () => !me.vehicle);
check(t >= 0 && !car.seats.includes(me.id), `a cop pulls you out of a stopped car (${t.toFixed(1)} s)`);
t = run(6, () => pl.mode === Mode.Busted);
check(t >= 0, `then cuffs you on the road (${t.toFixed(1)} s later)`);

// 2. In a tank: no getting in.
({ car } = scene('tank'));
t = run(6, () => !me.vehicle || pl.mode === Mode.Busted);
check(!!me.vehicle, 'nobody drags you out of a tank');

// 3. Driving off: the cop can't grab a moving car.
({ car } = scene('sedan'));
t = run(4, () => !me.vehicle, true);
check(!!me.vehicle, 'a car driving away keeps its driver');

// 4. Wanted badly enough to be shot: a cop close by still comes to the door and drags you out.
lethal = true;
let cop;
({ car, cop } = scene('sedan', 'cop', 'attack'));
t = run(10, () => !me.vehicle);
if (t < 0) console.log('  cop', cop.ai!.task, cop.ai!.target === me.id, cop.body.x.toFixed(1), cop.body.y.toFixed(1), 'car', car.body.x.toFixed(1), car.body.y.toFixed(1), Math.hypot(car.body.vx, car.body.vy).toFixed(2), 'me', me.vehicle, car.id, pl.mode, me.dead);
check(t >= 0 && !car.seats.includes(me.id), `a cop out to shoot you pulls you out first (${t.toFixed(1)} s)`);
lethal = false;

// 5. Someone you've made angry (a driver you rammed) walks up, drags you out and lays into you.
let civ;
({ car, cop: civ } = scene('sedan', 'civilian', 'attack'));
civ.weapons = [civ.weapons[0]]; civ.wi = 0; // bare hands
pl.wanted = 0;
const hp0 = me.hp;
t = -1;
for (let k = 0; k < 10 * 30 && t < 0; k++) { pl.queue.push([0, 0, 0, 0, 0, me.aim, 0, -1]); room.tick(); if (!me.vehicle) t = k / 30; }
check(t >= 0 && !car.seats.includes(me.id), `an angry civilian pulls you out of your car (${t.toFixed(1)} s)`);
for (let k = 0; k < 6 * 30; k++) { pl.queue.push([0, 0, 0, 0, 0, me.aim, 0, -1]); room.tick(); }
check(me.hp < hp0, `and lays into you on the road (hp ${hp0} → ${Math.round(me.hp)})`);

process.exit(failures ? 1 : 0);
