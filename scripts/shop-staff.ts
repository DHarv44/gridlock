// Exercise the saved roster, shift boundaries, and an observed handoff with real pedestrian movement.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { formatGameTime } from '../src/shared/gameTime';
import { PEDS, PROPERTIES, RULES, SERVICES, pedIndex } from '../src/shared/packs';
import { counterClosed, SHOP_SHIFTS, workingShift } from '../src/shared/shopHours';
import { updateAi } from '../src/server/game/ai/brain';
import { updateNpcPeds } from '../src/server/game/systems/movement';
import { inspectEntity } from '../src/server/game/inspection';
import { ResidentPool } from '../src/server/game/residentPool';
import { shopCounters } from '../src/server/game/shopStaff';
import { World } from '../src/server/game/world';

assert.equal(formatGameTime(0), '12:00 AM');
assert.equal(formatGameTime(11 * 60 + 59.9), '11:59 AM');
assert.equal(formatGameTime(12 * 60), '12:00 PM');
assert.equal(formatGameTime(13 * 60 + 5), '1:05 PM');
assert.equal(formatGameTime(24 * 60 - 0.1), '11:59 PM');
assert.equal(formatGameTime(24 * 60), '12:00 AM');

assert(counterClosed('day', 539));
assert.equal(counterClosed('day', 540), undefined);
assert(counterClosed('day', 1020));
assert(counterClosed('extended', 479));
assert.equal(counterClosed('extended', 480), undefined);
assert.equal(counterClosed('extended', 1439), undefined);
assert.equal(counterClosed('extended', 0), 'Counter closed · 8:00 AM–12:00 AM');
assert.equal(counterClosed('continuous', 0), undefined);
assert(workingShift(22 * 60, 359));
assert(!workingShift(22 * 60, 360));
assert(!workingShift(8 * 60, 960) && workingShift(16 * 60, 960));

const dir = mkdtempSync(join(tmpdir(), 'gridlock-clerks-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
try {
  const room = new Room('SHOP', RULES.citySeed);
  const roster = (r: typeof room) => r.census.residents.filter(p => p.job?.role === 'clerk');
  const before = roster(room);
  assert(before.length > 0);
  for (const i of room.world.city.interiors.filter(i => i.clerkArch === RULES.clerk)) {
    const spec = (i.property ? PROPERTIES : SERVICES)[i.place.spec];
    const crew = before.filter(r => r.job!.lot === i.place.lot);
    assert.deepEqual(crew.map(r => r.job!.start).sort((a,b) => a-b), SHOP_SHIFTS[spec.counterHours!]);
    assert(crew.every(r => r.identity && r.job!.duration === 480));
  }
  room.persist();
  const reopened = new Room('SHOP', RULES.citySeed);
  assert.deepEqual(roster(reopened), before);

  const customer = reopened.join('Customer', { send() {}, close() {} });
  reopened.stop();
  if (typeof customer === 'string') throw Error(customer);
  const bank = reopened.world.city.services.find(s => SERVICES[s.spec].verb === 'bank')!;
  const player = reopened.world.peds.get(customer.pid)!;
  Object.assign(player.body, bank.counter ?? { x: bank.x, y: bank.y });
  customer.cash = 10;
  reopened.world.gameMinutes = 17 * 60;
  assert.match(reopened.econ.buy(customer, 'deposit', '1', bank.id)!, /closed/i);
  assert.equal(customer.cash, 10);
  reopened.world.gameMinutes = 9 * 60;
  assert.equal(reopened.econ.buy(customer, 'deposit', '1', bank.id), null);
  const atm = reopened.econ.atms[0];
  if (atm) {
    player.body.x = atm.x; player.body.y = atm.y;
    reopened.world.gameMinutes = 0;
    assert.equal(reopened.econ.buy(customer, 'deposit', '1', -1 - atm.id), null);
  }

  const w = new World(RULES.citySeed);
  w.gameMinutes = 12 * 60 + 29;
  const c = reopened.census;
  const counters = shopCounters(w, c);
  // A shop's (a dealer's sales desk has three shifts too, but a salesman says he's waiting on customers).
  const counter = [...counters.values()].find(c => c.starts.length === 3 && c.interior.clerkArch === RULES.clerk)!;
  const lot = counter.interior.place.lot;
  const [first, relief] = counter.staff;
  assert(first && relief);
  const home = c.households[first.household - 1].lot;
  // Observe both the relief clerk walking in from home and the outgoing clerk walking back: from a
  // minute before he sets out (his walk, padded, before his shift), while she's still serving.
  w.gameMinutes = Math.min(12 * 60 + 29, relief.job!.start - (relief.job!.travelMinutes ?? 0) - 1);
  assert(workingShift(first.job!.start, w.gameMinutes));
  first.occupiedLot = lot;
  relief.occupiedLot = c.households[relief.household - 1].lot;
  const scene = { ...c, residents: [first, relief] };
  const pool = new ResidentPool(w, scene, undefined, new Map([[lot, counter]]));
  let watching = true;
  w.nearestPlayerDist2 = () => watching ? 0 : Infinity;
  const living = () => [...w.peds.values()].filter(p => p.resident);
  const serving = () => living().filter(p => p.ai?.post === counter.interior.clerk);
  const tick = (n: number) => {
    for (let i = 0; i < n; i++) {
      w.time += 1/30;
      w.gameMinutes += 1/30;
      if (i % 15 === 0) { pool.update(); pool.resumeWalks(); }
      w.rebuildHashes(); updateAi(w, 1/30); updateNpcPeds(w, 1/30);
      assert.equal(new Set(living().map(p => p.resident!.id)).size, living().length);
    }
  };
  pool.update();
  assert.equal(serving()[0]?.resident, first);
  const info = inspectEntity(w, scene, serving()[0].id)!;
  assert.equal(info.title, first.identity!.name);
  // What a clerk does at the counter is the pack's to say ("Working the counter", "Minding the store").
  const atCounter = PEDS[pedIndex(RULES.clerk)].atPost;
  assert(atCounter && info.rows.some(([key, value]) => key === 'Activity' && value === atCounter));
  assert(info.rows.some(([key, value]) => key === 'Home' && value.includes('unit')));
  watching = false; pool.update();
  assert.equal(serving().length, 0);
  watching = true; pool.update();
  assert.equal(serving()[0]?.resident, first);
  // Ten minutes into the relief's shift: he's at the counter and the first is on her way home. (Where
  // the aisle's too narrow to pass he waits out in the shop and comes round once she's out of it.)
  tick(Math.round((relief.job!.start + 10 - w.gameMinutes) * 30));
  assert.deepEqual(serving().map(p => p.resident), [relief]);
  assert.equal(living().find(p => p.resident === first)?.commute?.lot, home);
  // Within four hours she's home (and may well go out again later on an errand, so stop on arrival).
  for (let m = 0; m < 240 && first.occupiedLot !== home; m++) tick(30);
  assert.equal(first.occupiedLot, home, 'the outgoing clerk physically reaches home');
  const onDuty = serving()[0];
  onDuty.dead = true; relief.deceased = true; onDuty.deadT = 1;
  pool.update();
  assert.equal(counter.staff[1], relief, 'keep a downed worker assigned while medics can revive them');
  // Anyone not already behind a counter or at a post can take the job: a jobseeker, or someone who'd
  // swap a farther workplace for it (with a city this size the census may have no jobseekers left).
  scene.residents.push(...c.residents.filter(r => !r.job?.role && !r.side?.role));
  onDuty.deadT = 121;
  pool.update();
  const replacement = counter.staff[1];
  assert(replacement && replacement !== relief && replacement.job?.start === relief.job?.start);
  assert.equal(serving()[0]?.resident, replacement);
  assert(w.peds.has(onDuty.id), 'the replacement can work without removing the old clerk in front of a player');
  console.log('Counter hours, three rosters, save/reopen, streaming, shift handoff and walk home passed');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
