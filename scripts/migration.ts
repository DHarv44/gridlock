import assert from 'node:assert/strict';
import { Room } from '../src/server/room';
import { canWork, openJobSlots } from '../src/server/game/census';
import { RULES, PEDS } from '../src/shared/packs';
import { affordable, HousingMarket } from '../src/server/game/housing';
import { inspectBuilding, inspectEntity } from '../src/server/game/inspection';
import { spawnPed } from '../src/server/game/factory';
import { meet } from '../src/server/game/systems/meet';
import { Rng } from '../src/shared/rng';
import { settled } from './saveStore';

for (const seed of [RULES.citySeed, RULES.citySeed + 1]) {
  const code = seed === RULES.citySeed ? 'MOVE' : 'MVIN';
  const room = new Room(code, seed);
  room.stop();
  const { census: c, world: w } = room, market = room.housing!, rent = room.homelessness!;
  // Repeating a hire or moving back to the same address cannot multiply
  // a commuter's odds of being picked or retain years of superseded routes.
  const pool = (room as unknown as { pop: { residents: {
    refresh(r: typeof c.residents[number]): void;
    cells: Map<string, { resident: typeof c.residents[number] }[]>;
    transit: { cells: Map<string, { person: typeof c.residents[number] }[]> };
  } } }).pop.residents;
  const commuter = c.residents.find(r => r.job?.travelMinutes && !r.job.role && c.households[r.household - 1].lot !== r.job.lot)!;
  const sizes = () => [
    [...pool.cells.values()].reduce((n, list) => n + list.filter(e => e.resident === commuter).length, 0),
    [...pool.transit.cells.values()].reduce((n, list) => n + list.filter(t => t.person === commuter).length, 0),
  ];
  const original = sizes(), commuteJob = commuter.job!;
  assert(original.every(n => n > 0));
  const work = commuteJob.lot;
  for (let i = 0; i < 100; i++) {
    commuteJob.lot = i % 2 ? work : c.households[commuter.household - 1].lot;
    pool.refresh(commuter);
    if (!i) assert.equal(sizes()[1], 0, 'working at home clears the old commute');
  }
  assert.deepEqual(sizes(), original, 'repeated changes keep only current locations and route');
  const count = () => c.residents.filter(r => !r.deceased).length;
  const start = count(), before = c.residents.length;
  market.update();
  rent.update();
  for (let i = 0; i < 24 * 30; i++) {
    w.gameMinutes += 60;
    if (w.gameMinutes >= 1440) { w.gameMinutes -= 1440; w.gameDay++; }
    w.estimates!.update();
    market.update();
    rent.update();
  }
  const arrivals = c.residents.slice(before), departed = c.residents.filter(r => r.moved).length;
  const openings = openJobSlots(c), seeking = c.residents.filter(canWork).length;
  console.log({ seed, start, end: count(), arrivals: arrivals.length, departed, seeking, openings: openings.length });
  assert.ok(arrivals.length && departed && seeking && openings.length);
  assert.ok(arrivals.every(r => r.arrived && r.identity?.name));
  assert.ok(Math.abs(count() - start) < start * 0.05);
  assert.equal(new Set(c.residents.map(r => r.id)).size, c.residents.length);
  if (seed === RULES.citySeed) continue;

  const lot = openings.find(l => w.city.lots[l].building)!;
  const pos = w.city.lots[lot].rect;
  const heard: string[] = [];
  const pl = room.join('Visitor', { send: s => { const m = JSON.parse(s); if (m.t === 'meet') heard.push(m.says); }, close() {} });
  if (typeof pl === 'string') throw Error(pl);
  room.stop();
  const observer = w.peds.get(pl.pid)!;
  observer.body.x = pos.x0; observer.body.y = pos.y0;
  const building = inspectBuilding(w, c, lot, observer, () => undefined)!;
  assert.ok(building.rows.some(([k, v]) => k === 'Staffing' && v.includes(openings.filter(l => l === lot).length + ' open')));
  const person = arrivals.find(r => !r.deceased && r.job)!;
  const npc = spawnPed(w, PEDS.findIndex(p => p.id === person.archetype), pos.x0 + 1, pos.y0);
  npc.resident = person; npc.npcName = person.identity!.name; npc.ai!.task = 'stand';
  assert.ok(inspectEntity(w, c, npc.id)?.rows.some(([k, v]) => k === 'Moved here' && v === person.arrived));
  meet(w, pl, observer, npc, false);
  assert.ok(heard[0].includes(person.arrived!));
  await room.leave(pl);
  await room.persist();
  await settled();
  const saved = new Room(code, seed);
  saved.stop();
  assert.equal(saved.census.residents.find(r => r.id === person.id)?.arrived, person.arrived);
  console.log('Inspection, introduction and arrival history after reload passed.');

  // One isolated rental. Neither an absent employer nor an unaffordable offer may
  // consume a household ID. Reducing the rent must leave the same vacancy usable.
  const home = c.households.find(h => market.market(h) && h.let)!;
  const rental = { id: 1, lot: home.lot, unit: home.unit, let: { since: 0, rent: 100000 } };
  const address = { lot, homes: 0, jobs: 0 };
  const small: typeof c = { households: [rental], addresses: [address], residents: [] };
  const isolated = new HousingMarket(w, small, { live: () => false, refresh() {}, rehome() {} });
  Object.assign(RULES, { homeSalePerHour: 1, homeSaleQuietPerHour: 1, homeMoveOutPerHour: 0 });
  const advance = () => {
    w.gameMinutes += 60;
    if (w.gameMinutes >= 1440) { w.gameMinutes -= 1440; w.gameDay++; }
    isolated.update();
  };
  isolated.update();
  advance();
  assert.equal(small.residents.length, 0);
  address.jobs = 1;
  for (let i = 0; i < 5; i++) advance();
  assert.equal(small.households.length, 1);
  assert.deepEqual(openJobSlots(small), [lot]);
  assert.ok(!affordable(rental, [person]));
  rental.let.rent = 10;
  for (let i = 0; i < 8 && !small.residents.length; i++) advance();
  assert.equal(small.residents.filter(r => r.job).length, 1);
  assert.deepEqual(openJobSlots(small), []);
  const worker = small.residents.find(r => r.job)!;
  address.jobs++;
  worker.side = { ...worker.job!, start: (worker.job!.start + 720) % 1440 };
  assert.deepEqual(openJobSlots(small), []);
  console.log('No employer, unaffordable rent, successful lease and second job accounting passed.');

  // A local applicant can take a new opening without moving house.
  const rules = RULES.migration!;
  const localWorker = { ...worker, id: 999, job: null, side: null, age: 30, role: 'head' as const };
  small.residents.push(localWorker);
  address.jobs++;
  rules.search = 1;
  rules.turnover = 0;
  for (let day = 0; day < 5 && !localWorker.job; day++) { w.gameDay++; isolated.update(); }
  assert.ok(localWorker.job);
  assert.deepEqual(openJobSlots(small), []);
  console.log('Local job seeker filled the opening.');

  RULES.homeless.behindPerDay = 0;
  rules.leaveJobless = 1;
  const solo = c.households.find(h => {
    if (!market.market(h) || h.sale || h.let) return false;
    const group = c.residents.filter(r => !r.deceased && r.household === h.id);
    return group.length === 1 && group[0].job && !market.busy(group[0]);
  })!;
  const local = c.residents.find(r => r.household === solo.id && !r.deceased)!;
  const job = local.job;
  local.job = null;
  const checkRent = () => rent.rent(new Rng(83));
  checkRent();
  assert.equal(solo.joblessSince, w.gameDay);
  w.gameDay += rules.joblessDays - 1;
  checkRent();
  assert.ok(!local.moved);
  local.job = job;
  checkRent();
  assert.equal(solo.joblessSince, undefined);
  local.job = null;
  checkRent();
  w.gameDay += rules.joblessDays;
  checkRent();
  assert.ok(local.moved && local.mourned && (solo.sale || solo.let));
  const homeOf = c.households[person.household - 1];
  const district = w.estimates!.districtOf(homeOf.lot);
  const heat = w.estimates!.crimeHeat.bind(w.estimates!);
  w.estimates!.crimeHeat = id => w.estimates!.districtOf(id) === district ? rules.crimeHeat : 0;
  rules.leaveRough = 1;
  checkRent();
  const affected = c.households.filter(h => h.roughSince !== undefined);
  assert.ok(affected.length);
  w.gameDay += rules.roughDays - 1;
  checkRent();
  assert.ok(affected.every(h => !h.sale && !h.let));
  w.estimates!.crimeHeat = heat;
  checkRent();
  assert.ok(affected.every(h => h.roughSince === undefined));
  w.estimates!.crimeHeat = id => w.estimates!.districtOf(id) === district ? rules.crimeHeat : 0;
  checkRent();
  w.gameDay += rules.roughDays;
  checkRent();
  assert.ok(affected.some(h => h.sale || h.let));
  assert.ok(c.residents.some(r => r.moved && r.history?.some(line => line.includes('local crime'))));
  assert.ok(c.residents.every(r => !r.moved || (!r.job?.role && !r.side)));
  console.log('Income recovery, long joblessness, district recovery, sustained crime and protected posts passed.');
}
