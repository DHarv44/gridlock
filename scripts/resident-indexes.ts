// Exercise housing, employment and family life together across four years.
// Check actual cell contents, including obsolete entries hidden by spawn filters.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Resident } from '../src/server/game/census';
import type { Room as GameRoom } from '../src/server/room';

function check(room: GameRoom, stage: string) {
  const c = room.census;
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

const dir = mkdtempSync(join(tmpdir(), 'gridlock-indexes-'));
process.env.GRIDLOCK_DATA = dir;
try {
  const { Room } = await import('../src/server/room');
  for (const seed of [1337, 1338]) {
    const code = seed === 1337 ? 'INDX' : 'INDY';
    const room = new Room(code, seed);
    room.stop();
    const { world: w, housing, homelessness, life } = room;
    assert(housing && homelessness && life);
    check(room, seed + ' start');
    housing.update();
    homelessness.update();
    for (let i = 1; i <= 720; i++) {
      w.gameMinutes += 60;
      if (w.gameMinutes >= 1440) { w.gameMinutes -= 1440; w.gameDay++; }
      w.estimates!.update();
      housing.update();
      life.update();
      homelessness.update();
      if (i % 168 === 0 || i === 720) check(room, seed + ' day ' + i / 24);
    }
    await room.persist();
    const reopened = new Room(code, seed, undefined, undefined, undefined, true);
    reopened.stop();
    check(reopened, seed + ' reload');
  }
} finally { rmSync(dir, { recursive: true, force: true }); }
