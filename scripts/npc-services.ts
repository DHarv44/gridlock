// Regression checks for dispatch retries, service crew release, and fixed NPC posts.
import assert from 'node:assert/strict';
import { RULES, pedIndex } from '../src/shared/packs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { walkCommute } from '../src/server/game/ai/commute';
import { updateNpcPeds } from '../src/server/game/systems/movement';
import { revive, setTask } from '../src/server/game/ai/tasks';
import { killPed } from '../src/server/game/combat/damage';
import { seatPed, spawnPed, unseatPed } from '../src/server/game/factory';
import { Dispatch } from '../src/server/game/systems/dispatch';
import { Population } from '../src/server/game/systems/population';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-services-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const room = new Room('SERV', RULES.citySeed);
room.stop();
const pl = room.join('Observer', { send() {}, close() {} });
room.stop();
if (typeof pl === 'string') throw new Error(pl);
const w = room.world, me = w.peds.get(pl.pid)!;
const shop = w.city.interiors.find(i => i.clerkArch)!;
const { x, y } = shop.clerk;
const dispatch = new Dispatch(w);
const fire = (fx: number, fy: number) => {
  const id = w.id();
  w.fires.set(id, { id, kind: 'fire', x: fx, y: fy, r: 3, life: 30, owner: 0 });
  return id;
};
const squads = (key: string) => [...w.squads.values()].filter(s => s.key === key);
function poll(n = 1) {
  while (n-- > 0) { w.time++; w.rebuildHashes(); dispatch.update(1); }
}
const distant = fire(x + 500, y);
fire(x, y);
fire(x + 1, y);
me.body.x = x; me.body.y = y;
const body = spawnPed(w, pedIndex('civilian'), x, y);
body.dead = true; body.deadT = 4;
// Patrols exist before calls, with two two-officer units at each Bayhaven precinct.
poll();
const patrols = squads('patrol'), cityCars = patrols.filter(s => w.vehicles.get(s.vehicle)!.spec.id === 'police');
assert.equal(cityCars.length, 6);
assert.equal(new Set(cityCars.map(s => w.vehicles.get(s.vehicle)!.stationLot)).size, 3);
assert.equal(patrols.length, 8);
assert.equal(patrols.filter(s => w.vehicles.get(s.vehicle)!.spec.id === 'county_suv').length, 2);
poll(10);
assert.equal(squads('medic').length, 1);
assert.equal(squads('fire').length, 1);
assert.notEqual(squads('fire')[0].incident?.target, distant);
const ambulance = squads('medic')[0], vehicle = w.vehicles.get(ambulance.vehicle)!;
const [driver, partner] = ambulance.members.map(id => w.peds.get(id)!);
// A second casualty at this scene shares the ambulance. An independent scene gets its own.
const another = spawnPed(w, pedIndex('civilian'), x + 2, y);
const separate = spawnPed(w, pedIndex('civilian'), x + 65, y);
for (const p of [another, separate]) { p.dead = true; p.deadT = 4; }
poll(12);
assert.equal(squads('medic').length, 2);
assert(squads('medic').some(s => s.incident?.x === separate.body.x));
for (const p of [driver, partner]) {
  unseatPed(w, p);
  Object.assign(p.body, { x, y });
  setTask(p, 'revive');
  revive(w, p, 1 / 30);
}
assert.deepEqual(new Set([driver.ai!.target, partner.ai!.target]), new Set([body.id, another.id]));
const late = spawnPed(w, pedIndex('civilian'), x + 1, y);
late.dead = true; late.deadT = 4;
poll();
const treat = (p: typeof driver) => {
  const patient = w.peds.get(p.ai!.target)!;
  Object.assign(p.body, { x: patient.body.x, y: patient.body.y });
  return revive(w, p, 3.1);
};
assert(!treat(driver) && driver.ai!.target === late.id, 'crew picks up a new patient at the scene');
assert(!treat(partner), 'spare medic waits while partner treats the last patient');
assert(treat(driver) && revive(w, partner, 1 / 30));
assert(body.revived && another.revived && late.revived && separate.dead);
for (const p of [driver, partner]) setTask(p, 'return', vehicle.id);
poll();
assert.equal(ambulance.key,'returning');
assert(vehicle.persistent && driver.persistent && partner.persistent);
seatPed(w,driver,vehicle,0); seatPed(w,partner,vehicle,1);
poll(3);
assert(!w.squads.has(ambulance.id));
assert(!driver.duty && !partner.duty);

const second = fire(x + 40, y);
const queued = fire(x + 80, y);
poll(10);
assert.equal(squads('fire').length, 2);
assert(squads('fire').some(s => s.incident?.target === second));
assert(!squads('fire').some(s => s.incident?.target === queued));
w.fires.delete(second);
const finished = squads('fire').find(s => s.incident?.target === second)!;
setTask(w.peds.get(finished.members[0])!, 'drive');
// Let the returning crew check in at its station. The underlying call remains queued.
poll(3);
const freed = w.services!.units.find(u => u.kind === 'fire' && !u.squad)!;
const staff = w.services!;
const station = w.city.services.find(s => s.lot === freed.lot)!;
const ready = () => freed.posts.every(post => staff.readyAt(post, station.x, station.y));
for (let tick = 0; tick < 30 * 90 && !ready(); tick++) {
  w.time += 1/30; w.rebuildHashes();
  for (const post of freed.posts) {
    const p = staff.pool.live(staff.current(post)!);
    if (p?.commute) walkCommute(w,p,p.commute,1/30);
  }
  updateNpcPeds(w,1/30);
}
assert(ready(), 'the released firefighters reach their station before taking the queued call');
poll(3);
assert(squads('fire').some(s => s.incident?.target === queued), 'dispatch the queued fire when a slot opens');

const lost = squads('fire')[0];
for (const id of lost.members) killPed(w,w.peds.get(id)!,null);
poll();
assert(!w.squads.has(lost.id));
assert(lost.members.every(id=>w.peds.get(id)?.resident?.deceased));
const population = new Population(w);
population.update(1);
const clerks = () => [...w.peds.values()].filter(p => p.spec.id === shop.clerkArch && p.ai?.post?.x === x && p.ai.post.y === y);
const clerk = clerks()[0];
assert(clerk);
clerk.dead = true; clerk.deadT = 4;
population.update(1);
driver.body.x = x; driver.body.y = y;
setTask(driver, 'revive', clerk.id);
assert(revive(w, driver, 3));
w.time += 125; population.update(1);
assert.deepEqual(clerks().map(p => p.id), [clerk.id]);
assert.equal(clerk.ai?.task, 'stand');
clerk.dead = true; clerk.deadT = 121;
population.update(1);
assert(w.peds.has(clerk.id), 'the old clerk stays visible beside the player');
assert.notEqual(clerks()[0]?.id, clerk.id, 'the replacement takes over the post');
assert.equal(clerks().length, 1);
console.log('NPC service and fixed-post checks passed');
