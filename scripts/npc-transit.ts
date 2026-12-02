// Commuters on their way (server transit.ts): everyone with a job far from home has a travel time,
// is somewhere between the two while travelling (and nowhere else), and can be met mid-trip.
// `npx tsx scripts/npc-transit.ts`
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-transit-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { onTheWay } = await import('../src/server/game/transit');
const { scheduledLot } = await import('../src/server/game/census');
try {
  const room = new Room('TRNS', RULES.citySeed);
  room.stop();
  const { census } = room, w = room.world;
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
  console.log(`${commuters.length} commuters; leaving in time, met on the way and home after the shift passed.`);
} finally { rmSync(dir, { recursive: true, force: true }); }
