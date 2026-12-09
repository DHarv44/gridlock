// Commuters on their way (server transit.ts): everyone with a job far from home has a travel time,
// is somewhere between the two while traveling (and nowhere else), and can be met mid-trip.
// `npx tsx scripts/npc-transit.ts`
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-transit-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { onTheWay, TransitIndex } = await import('../src/server/game/transit');
const { scheduledLot } = await import('../src/server/game/census');
try {
  const room = new Room('TRNS', RULES.citySeed);
  room.stop();
  const { census } = room, w = room.world;
  const { householdResidents, residentView } = await import('../src/server/censusSnapshot');
  const member = census.residents[0], homeId = member.household;
  const otherId = census.households.find(h => h.id !== homeId)!.id;
  const checkFamilies = () => {
    for (const id of [homeId, otherId]) {
      const expected = census.residents.filter(c => c.household === id);
      const actual = householdResidents(census, id);
      assert.equal(actual.length, expected.length);
      assert.ok(actual.every((c, i) => c === expected[i]), 'family lookup preserves order and tracked identities');
    }
  };
  const view = residentView(census, member);
  member.household = otherId;
  assert.equal(view.household, otherId);
  checkFamilies();
  member.household = homeId;
  const arrival = { ...member, id: census.residents.length + 1 };
  census.residents.push(arrival);
  checkFamilies();
  arrival.household = otherId;
  checkFamilies();
  census.residents.pop();
  checkFamilies();
  const commuters = census.residents.filter(r => r.job && !r.job.role && census.households[r.household - 1].lot !== r.job.lot);
  assert.ok(commuters.length > 1000, 'most workers commute');
  assert.ok(commuters.every(r => r.job!.travelMinutes !== undefined), 'every commute has a travel time');
  // Long enough to be met on the way, and they set off in time to arrive by the start of the shift.
  const r = commuters.find(c => c.job!.travelMinutes! >= 40)!;
  const job = r.job!, home = census.households[r.household - 1].lot;
  const at = (m: number) => onTheWay(w.city, census, r, ((m % 1440) + 1440) % 1440);
  assert.equal(at(job.start - job.travelMinutes! - 1), undefined, 'at home before setting off');
  const early = at(job.start - job.travelMinutes! + 1)!, late = at(job.start - 1)!;
  assert.ok(early && late && early.to === job.lot, 'heading to work');
  const work = w.city.lots[job.lot].rect, wx = (work.x0 + work.x1) / 2, wy = (work.y0 + work.y1) / 2;
  assert.ok(Math.hypot(late.x - wx, late.y - wy) < Math.hypot(early.x - wx, early.y - wy), 'getting closer');
  assert.equal(at(job.start + 10), undefined, 'at work during the shift');
  assert.equal(scheduledLot(census, r, (job.start + 10) % 1440), job.lot);
  const back = at(job.start + job.duration + 1)!;
  assert.ok(back && back.to === home, 'heading home when the shift ends');
  // Met mid-trip: a player standing where they are finds them passing.
  const minute = ((job.start - Math.round(job.travelMinutes! / 2)) % 1440 + 1440) % 1440;
  w.gameMinutes = minute;
  const mid = at(minute)!;
  const pool = (room as unknown as { pop: { residents: { nearby(x: number, y: number, e?: (c: typeof r) => boolean): typeof r | undefined } } }).pop.residents;
  assert.equal(pool.nearby(mid.x, mid.y, c => c === r), r, 'met on their way');
  // A 6 PM to 2 AM shift should still be at work at 1 AM. Check both
  // sides of midnight, a change of shift and a new departure hour.
  const night = { ...r, job: { ...job, start: 1080, duration: 480, travelMinutes: 40 } };
  const few = { ...census, residents: [night] };
  const index = new TransitIndex(w.city, few);
  const travelling = (minutes: number) => {
    const pos = onTheWay(w.city, few, night, minutes);
    if (!pos) return false;
    const passing: typeof few.residents = [];
    index.passing(pos.x, pos.y, minutes, passing);
    assert.ok(passing.includes(night), 'every active trip can be found at its position');
    return true;
  };
  assert.equal(travelling(60), false);
  assert.equal(travelling(120), true);
  assert.equal(travelling(159.9), true);
  assert.equal(travelling(160), false);
  index.passing(mid.x, mid.y, 1439, []);
  night.job.start = 20;
  index.add(night);
  assert.equal(travelling(1439), true);
  assert.equal(travelling(0), true);
  assert.equal(travelling(20), false);
  console.log(`${commuters.length} commuters; leaving in time, met on the way and home after the shift passed.`);
} finally { rmSync(dir, { recursive: true, force: true }); }
