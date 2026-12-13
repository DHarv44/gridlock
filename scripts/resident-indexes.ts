// Exercise housing, employment and family life together across four years.
// Check actual cell contents, including obsolete entries hidden by spawn filters.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Resident } from '../src/server/game/census';
import { snapshotCensus, householdResidents } from '../src/server/censusSnapshot';
import type { Room as GameRoom } from '../src/server/room';

function check(room: GameRoom, stage: string) {
  const c = room.census;
  const ids = new Set(c.residents.map(r => r.id));
  assert.equal(ids.size, c.residents.length, stage + ' unique resident IDs');
  if (!long) {
    const f = snapshotCensus(c)!;
    try {
      f.rows(c.residents, () => assert.fail(stage + ' untracked resident'));
      f.rows(c.households, () => assert.fail(stage + ' untracked household'));
    } finally { f.close(); }
  }
  type Trip = { person: Resident; home: number; work: number };
  const pool = room.world.services!.pool as unknown as {
    cells: Map<string, { resident: Resident; lot: number }[]>;
    transit: { cells: Map<string, Trip[]> };
  };
  const locations = new Map<Resident, number[]>(), trips = new Map<Resident, Trip>();
  for (const list of pool.cells.values()) for (const { resident, lot } of list) {
    const lots = locations.get(resident) ?? [];
    lots.push(lot);
    locations.set(resident, lots);
  }
  for (const list of pool.transit.cells.values()) for (const trip of list) {
    const previous = trips.get(trip.person);
    assert(!previous || previous === trip, 'multiple commute routes');
    trips.set(trip.person, trip);
  }
  for (const r of c.residents) {
    const home = c.households[r.household - 1].lot;
    const live = !r.deceased && !r.moved, job = r.job;
    const lots = [home];
    if (job && job.lot !== home) lots.push(job.lot);
    if (r.side && r.side.lot !== home) lots.push(r.side.lot);
    if (r.haunt) lots.push(r.haunt.lot);
    for (const o of r.outings ?? []) lots.push(o.lot);
    const label = stage + ' resident ' + r.id;
    assert.deepEqual((locations.get(r) ?? []).sort(), live ? lots.sort() : [], label);
    const trip = trips.get(r);
    if (live && job && !job.role && job.travelMinutes && job.lot !== home) {
      assert(trip && trip.home === home && trip.work === job.lot, label + ' missing or wrong route');
    } else assert(!trip, label + ' stale route');
  }
  console.log(stage, c.residents.length, 'records,', trips.size, 'commuters');
}

// Optional ten-year comparison. Use the same script on both revisions.
const long = process.argv.includes('--decade');
async function measure(room: GameRoom) {
  const { slotText } = await import('./saveStore');
  const c = room.census;
  await room.persist();
  const capture: number[] = [], lookup: number[] = [];
  let eager = 0;
  for (let n = 0; n < 25; n++) {
    eager = 0;
    const copy = <T extends object>(r: T) => { eager++; return { ...r }; };
    const f = snapshotCensus(c)!;
    f.rows(c.residents, copy);
    f.rows(c.households, copy);
    f.close();
    const a = performance.now();
    for (let i = 1; i <= 1000; i++) householdResidents(c, i);
    const b = performance.now();
    const save = room['capture']();
    const job = room['saver']['capture'](save, room['extras'](save));
    const end = performance.now();
    job.frame?.close();
    if (n >= 4) { lookup.push(b-a); capture.push(end-b); }
  }
  const median = (v: number[]) => v.sort((a,b) => a-b)[10].toFixed(3);
  console.log({ year: c.year, moved: c.residents.filter(r => r.moved).length,
    dead: c.residents.filter(r => r.deceased && !r.moved).length, homes: c.households.length,
    eager, lookupMs: median(lookup), captureMs: median(capture),
    saveKiB: Math.round(Buffer.byteLength(slotText('INDX', 'current') ?? '') / 1024) });
}

// A family created mid-session can move and change names while two incremental
// saves overlap. Neither save should see later edits or need eager row copies.
async function checkArrivals() {
  const { trackCensus, appendHousehold, appendResident, playerHomes } =
    await import('../src/server/censusSnapshot');
  const { encodeResident } = await import('../src/server/residentCodec');
  const c: import('../src/server/game/census').Census = { households: [], residents: [], addresses: [] };
  trackCensus(c);
  const h = appendHousehold(c, { id: 1, lot: 1, unit: 0, surname: 'Jones' });
  assert.deepEqual(playerHomes(c), []);
  const other = appendHousehold(c, { id: 2, lot: 2, unit: 1, owner: 'B' });
  assert.deepEqual(playerHomes(c), [other]);
  h.tenant = { key: 'A', rent: 10, owed: 0 };
  assert.deepEqual(playerHomes(c), [h, other]);
  delete other.owner;
  assert.deepEqual(playerHomes(c), [h]);
  delete h.tenant;
  assert.deepEqual(playerHomes(c), []);
  other.owner = 'B';
  assert.deepEqual(playerHomes(c), [other]);
  delete other.owner;
  const r = appendResident(c, { id: 1, household: 1, job: null, identity: { name: 'Ann Jones', gender: 'female' } });
  const later = appendResident(c, { id: 2, household: 2, job: null });
  const pin = () => {
    const f = snapshotCensus(c)!;
    const [resident] = f.rows(c.residents, () => assert.fail('untracked arrival'));
    const [home] = f.rows(c.households, () => assert.fail('untracked household'));
    const saved = encodeResident(r), address = JSON.stringify(h);
    return () => {
      assert.equal(f.encode(resident, true), saved);
      assert.equal(f.encode(home, false), address);
      f.close();
    };
  };
  const first = pin();
  r.household = 2;
  r.identity!.name = 'Ann Smith';
  h.gone = true;
  assert.deepEqual(householdResidents(c, 1), []);
  assert.deepEqual(householdResidents(c, 2), [r, later]);
  const second = pin();
  delete h.gone;
  r.identity!.name = 'Ann Taylor';
  second();
  first();
  pin()();
  // A raw append can have outside aliases. Never advance the tracked prefix past it.
  const raw = { id: 3, household: 1, job: null };
  c.residents.push(raw);
  const last = appendResident(c, { id: 4, household: 2, job: null });
  raw.household = 2;
  assert.deepEqual(householdResidents(c, 2), [r, later, raw, last]);
  const fallback = snapshotCensus(c)!;
  const rows = fallback.rows(c.residents, row => ({ ...row }));
  raw.household = 1;
  assert.equal(fallback.encode(rows[2], true), encodeResident({ ...raw, household: 2 }));
  fallback.close();
  const extra = { id: 3, lot: 3, unit: 1, owner: 'C' };
  c.households.push(extra);
  assert(playerHomes(c).includes(extra));
}

const dir = mkdtempSync(join(tmpdir(), 'gridlock-indexes-'));
process.env.GRIDLOCK_DATA = dir;
try {
  if (!long) await checkArrivals();
  const { Room } = await import('../src/server/room');
  for (const seed of long ? [1337] : [1337, 1338]) {
    const code = seed === 1337 ? 'INDX' : 'INDY';
    const room = new Room(code, seed);
    room.stop();
    const { world: w, housing, homelessness, life } = room;
    assert(housing && homelessness && life);
    check(room, seed + ' start');
    if (long) await measure(room);
    housing.update();
    homelessness.update();
    for (let i = 1; i <= (long ? 1680 : 720); i++) {
      w.gameMinutes += 60;
      if (w.gameMinutes >= 1440) { w.gameMinutes -= 1440; w.gameDay++; }
      w.estimates!.update();
      housing.update();
      life.update();
      homelessness.update();
      if (i % 168 === 0 || i === 720) check(room, seed + ' day ' + i / 24);
    }
    if (long) await measure(room);
    await room.persist();
    const history = (r: Resident) => [r.id, r.household, r.identity?.name, !!r.deceased, !!r.moved];
    const employment = (r: Resident) => [r.id, r.job?.lot, r.job?.firm, r.job?.start, r.job?.role, r.side?.lot, r.side?.start];
    const before = room.census.residents.map(history);
    const roster = room.census.residents.map(employment);
    const reopened = new Room(code, seed, undefined, undefined, undefined, true);
    reopened.stop();
    check(reopened, seed + ' reload');
    assert.deepEqual(reopened.census.residents.map(employment), roster, 'reload preserves jobs and payroll');
    assert.deepEqual(reopened.census.residents.map(history), before, 'reload preserves resident history');
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
