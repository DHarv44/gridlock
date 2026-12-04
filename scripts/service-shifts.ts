// Exercise a legacy room, three real shift rosters, precinct beats and an ambulance call spanning handoff.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RULES, SERVICES, SERVICE_CALLS, UNIVERSE, WANTED, pedWith } from '../src/shared/packs';
import { SHOP_SHIFTS } from '../src/shared/shopHours';
import { World } from '../src/server/game/world';
import { createCensus, scheduledLot, type Job, type Resident } from '../src/server/game/census';
import { inspectEntity } from '../src/server/game/inspection';
import { spawnPed } from '../src/server/game/factory';
import { updateAi } from '../src/server/game/ai/brain';
import { updateNpcPeds, updateVehicles } from '../src/server/game/systems/movement';
import { updateTowing } from '../src/server/game/systems/towing';
import { StationFleet } from '../src/server/game/systems/stationFleet';
import { Dispatch } from '../src/server/game/systems/dispatch';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-duty-'));
process.env.GRIDLOCK_DATA = dir;
try {
  const { Room } = await import('../src/server/room');
  const { saveRoom, SAVE_VERSION } = await import('../src/server/persist');
  const seed = RULES.citySeed, code = 'DUTY';
  const legacy = createCensus(new World(seed).city, seed);
  saveRoom(code, { version: SAVE_VERSION, universe: UNIVERSE.id, seed, gameMinutes: 839, owners: [], profiles: {}, census: legacy });
  const room = new Room(code, seed), w = room.world, staff = w.services!;
  const roster = (room: InstanceType<typeof Room>) => [...room.world.services!.posts.values()].map(p =>
    [p.lot, p.key, ...p.staff.map(r => r ? [r.id, r.household, r.identity!.name, r.job!.start] : null)]);
  // Someone's post (their only service job): their first job, or a second one on top of a day job
  // (serviceRoster.ts) when the town has nobody out of work left to take it.
  const duty = (r: { job: Job | null; side?: Job | null }) => [r.job, r.side].find(j => j?.role === 'service');
  // Where someone off shift is due now: home, or their other job, or out.
  const next = (r: Resident) => scheduledLot(room.census, r, room.world.gameMinutes);
  // The post's job: their first, or (a guard's post can be) their second.
  const jobAt = (r: { job?: { post?: string; lot: number } | null; side?: { post?: string; lot: number } | null }, lot: number, key: string) =>
    [r.job, r.side].find(j => j?.lot === lot && j.post === key) as { start: number; duration: number; lot: number; post?: string } | undefined;
  const ids = new Set<number>();
  // Posts worked on every shift (the jail's day-only, night-off and round-the-clock posts: scripts/jail.ts).
  for (const post of [...staff.posts.values()].filter(p => p.starts.length === SHOP_SHIFTS.continuous.length && !p.held)) {
    assert.deepEqual(post.staff.map(r => jobAt(r!, post.lot, post.key)?.start), SHOP_SHIFTS.continuous, `${post.lot}/${post.key} ${post.title}`);
    for (const r of post.staff) {
      const job = r && jobAt(r, post.lot, post.key);
      assert(r?.identity && job?.duration === 480);
      assert(!ids.has(r.id) && room.census.households[r.household - 1].surname);
      ids.add(r.id);
    }
    if (post.starts.join() === SHOP_SHIFTS.continuous.join()) for (const [minute, slot] of [[359, 2], [360, 0], [839, 0], [840, 1], [1319, 1], [1320, 2], [0, 2]]) {
      w.gameMinutes = minute; assert.equal(staff.current(post), post.staff[slot]);
    }
  }
  w.gameMinutes = 839;
  room.persist();
  const reopened = new Room(code, seed);
  assert.deepEqual(roster(reopened), roster(room));
  const secondWorld = reopened.world, restored = secondWorld.services!;
  const reserveTest = new StationFleet(secondWorld, restored);
  reserveTest.update();
  const precinct = secondWorld.city.services.find(p => SERVICES[p.spec].verb === 'police')!;
  const local = restored.units.filter(u => u.kind === 'patrol' && u.lot === precinct.lot);
  const first = reserveTest.dispatch(WANTED[0].squads[0].squad, 'w1:0', 10, precinct, () => {});
  const backup = reserveTest.dispatch(WANTED[0].squads[0].squad, 'w1:0', 10, precinct, () => {});
  assert(first && local.some(u => u.squad === first.id), 'routine calls use the local precinct');
  assert(backup && !local.some(u => u.squad === backup.id), 'reserve officers cover a second request');
  assert(local.some(u => secondWorld.squads.get(u.squad!)?.key === 'patrol'));

  const observer = room.join('Observer', { send() { }, close() { } });
  if (typeof observer === 'string') throw Error(observer);
  room.stop();
  const dispatch = new Dispatch(w);
  dispatch.update(1);
  for (const station of w.city.services.filter(s => SERVICES[s.spec].verb === 'police')) {
    const pair = staff.units.filter(u => u.lot === station.lot && u.kind === 'patrol');
    assert.equal(pair.length, 2);
    assert.notDeepEqual(pair[0].beat[0], pair[1].beat[0]);
    for (const u of pair) {
      const sq = w.squads.get(u.squad!)!;
      assert.equal(sq.members.length, u.posts.length);
      assert.equal(w.vehicles.get(sq.vehicle)!.stationLot, station.lot);
      sq.members.forEach((id, i) => assert.equal(w.peds.get(id)!.resident, u.posts[i].staff[0]));
    }
  }
  for (const kind of ['medic', 'fire'] as const) {
    const units = staff.units.filter(u => u.kind === kind);
    assert.equal(units.length, Math.min(SERVICE_CALLS[kind].maxActive,
      w.city.services.filter(s => SERVICES[s.spec].verb === (kind === 'medic' ? 'hospital' : 'fire')).length));
    assert(units.every(u => u.vehicle && !u.squad && !w.vehicles.get(u.vehicle)!.seats.some(Boolean)));
  }
  updateTowing(w, 1 / 30);
  const trucks = [...w.vehicles.values()].filter(v => v.recoveryDriver);
  if (UNIVERSE.id === 'bayhaven') assert.equal(trucks.length, 3);
  const operators = trucks.map(v => w.peds.get(v.recoveryDriver!)!.resident!);
  for (const v of trucks) {
    const rows = Object.fromEntries(inspectEntity(w, room.census, v.id)!.rows);
    assert.match(rows.Job, /operator.*6:00 AM–2:00 PM/);
    assert.match(rows.Home, /Lot \d+, unit \d+/);
    assert.notEqual(rows.Family, 'Unknown');
  }

  const hospital = w.city.services.find(s => SERVICES[s.spec].verb === 'hospital')!;
  const near = w.map.nearestNode(hospital.x + 100, hospital.y + 75);
  const patient = spawnPed(w, pedWith('civilian'), near.x + 9, near.y + 9);
  patient.dead = true; patient.deadT = 4;
  Object.assign(w.peds.get(observer.pid)!.body, { x: patient.body.x + 46, y: patient.body.y + 20 });
  w.rebuildHashes(); dispatch.update(1);
  const ambulance = staff.units.find(u => u.kind === 'medic' && u.squad)!;
  const call = w.squads.get(ambulance.squad!)!;
  const crew = call.members.map(id => w.peds.get(id)!.resident!);
  w.gameMinutes = 840; w.time++; dispatch.update(1); updateTowing(w, 1 / 30);
  assert.deepEqual(call.members.map(id => w.peds.get(id)!.resident), crew);
  assert(crew.every(r => duty(r)!.start === 360));
  for (const [i, v] of trucks.entries()) {
    assert.equal(duty(w.peds.get(v.recoveryDriver!)!.resident!)!.start, 840);
    const walker = staff.pool.live(operators[i])!;
    // Off where they're due next: on foot, or first to the car they came to work in.
    assert(walker.collectingVin ? walker.collectingVin === operators[i].commuteVin : walker.commute!.lot === next(operators[i]));
    assert.notEqual(next(operators[i]), duty(operators[i])!.lot, 'the outgoing operator leaves the yard');
  }
  // A returning patrol does not take its precinct's second car off its beat.
  for (const u of staff.units.filter(u => u.kind === 'patrol' && u.returning)) {
    assert(staff.units.some(other => other.lot === u.lot && other.kind === 'patrol' && other.squad && !other.returning));
  }
  if (UNIVERSE.id === 'bayhaven') {
    const dt = 1 / 30;
    const relieved = () => staff.units.filter(u => u.kind === 'patrol').every(u => {
      const car = w.vehicles.get(u.vehicle ?? 0), driver = car && w.peds.get(car.seats[0]);
      return !!driver?.resident && duty(driver.resident)?.start === 840;
    });
    const homeAgain = () => operators.some(r => r.occupiedLot === next(r));
    // Ten minutes: off-shift operators may be walking to a day job across town, not just home.
    for (let tick = 0; tick < 30 * 600 &&(ambulance.squad || !relieved() || !homeAgain()); tick++) {
      w.time += dt; w.rebuildHashes(); updateAi(w, dt);
      updateNpcPeds(w, dt); updateVehicles(w, dt); w.rebuildHashes(); dispatch.update(dt);
    }
    assert(relieved(), 'both patrol crews at every precinct rotate back onto their beats');
    assert(patient.revived, 'the original crew reaches and treats the patient');
    assert(!ambulance.squad, 'both medics reboard and return their ambulance to the hospital');
    assert.equal(ambulance.vehicle, call.vehicle);
    assert(homeAgain(), 'an outgoing recovery operator gets where they\'re due next');
    for (const r of crew) {
      const walker = staff.pool.live(r)!;
      assert.equal(walker.commute!.lot, next(r));
    }
  }
  console.log('Emergency census, three shifts, precinct coverage, station caps, handoff and vehicle reuse passed.');
} finally { rmSync(dir, { recursive: true, force: true }); }
