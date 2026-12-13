// Personal NPCs and family life (server habits.ts, feelings.ts, lifeEvents.ts): residents keep a
// habit you can find them at, remember what you did to them and theirs and react on sight, and the
// years turn: aging, school leavers, babies, old age, and deaths that ripple through the family.
// `npx tsx scripts/family-life.ts`
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-life-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { RULES, pedWith } = await import('../src/shared/packs');
const { scheduledLot } = await import('../src/server/game/census');
const { relatives } = await import('../src/server/game/kinship');
const { inspectEntity } = await import('../src/server/game/inspection');
const { spawnPed } = await import('../src/server/game/factory');
try {
  const room = new Room('LIFE', RULES.citySeed);
  room.stop();
  const { census } = room, w = room.world, life = room.life!;
  type Pool = { nearby(x: number, y: number, e?: (c: unknown) => boolean): unknown };
  const pool = (room as unknown as { pop: { residents: Pool } }).pop.residents;
  // Habits: most grown-ups have a place they stop by, at an hour clear of work.
  const adults = census.residents.filter(r => (r.age ?? 30) >= 18);
  const regulars = adults.filter(r => r.haunt);
  assert.ok(regulars.length > adults.length * 0.4, 'most have a habit');
  const r0 = regulars.find(r => r.job && !r.job.role)!;
  assert.equal(scheduledLot(census, r0, r0.haunt!.at + 10), r0.haunt!.lot, 'there at their hour');
  assert.equal(scheduledLot(census, r0, (r0.job!.start + 30) % 1440), r0.job!.lot, 'at work on shift');
  w.gameMinutes = r0.haunt!.at + 10;
  const spot = w.city.lots[r0.haunt!.lot].rect;
  assert.equal(pool.nearby((spot.x0 + spot.x1) / 2, (spot.y0 + spot.y1) / 2, c => c === r0), r0, 'found at their haunt');
  // Grudges: kill someone and their family hates you, and says why when they see you.
  const sent: { t: string; text?: string }[] = [];
  const pl = room.join('Stranger', { send: (s: string) => sent.push(JSON.parse(s)), close() {} });
  room.stop();
  if (typeof pl === 'string') throw Error(pl);
  const me = w.peds.get(pl.pid)!;
  const victim = census.residents.find(r => !r.deceased && relatives(census, r).filter(k => (k.r.age ?? 30) >= 18).length >= 2)!;
  const kin = relatives(census, victim).find(k => (k.r.age ?? 30) >= 18)!.r;
  const body = spawnPed(w, pedWith('civilian'), me.body.x + 40, me.body.y);
  body.resident = victim;
  w.onKill(me, body);
  assert.equal(kin.feelings?.[pl.ownerKey], -100, 'the family hates their killer');
  assert.ok(kin.history?.at(-1)?.includes('killed by Stranger'));
  const seen = spawnPed(w, pedWith('civilian'), me.body.x + 6, me.body.y);
  seen.resident = kin;
  w.rebuildHashes();
  room.feelings.update();
  assert.ok(seen.ai!.task === 'attack' || seen.ai!.task === 'flee', 'they react on sight');
  assert.ok(sent.some(m => m.t === 'msg' && m.text?.includes('recognizes you')), 'and you know why');
  const rows = Object.fromEntries(inspectEntity(w, census, seen.id, pl.ownerKey)!.rows);
  assert.equal(rows['About you'], 'Hates you');
  // A death ripples: the household gets a new head, orphans go to kin, a firm passes to an heir.
  const hour = () => { w.gameMinutes += 60; if (w.gameMinutes >= 1440) { w.gameMinutes -= 1440; w.gameDay++; } life.update(); };
  life.update();
  const members = (h: number) => census.residents.filter(r => r.household === h && !r.deceased);
  const fam = census.households.find(h => { const m = members(h.id); return m.some(r => r.role === 'head') && m.some(r => r.role === 'partner') && m.some(r => r.role === 'child'); })!;
  const head = members(fam.id).find(r => r.role === 'head')!, partner = members(fam.id).find(r => r.role === 'partner')!;
  const firm = census.firms![0];
  firm.owner = 'resident:' + head.id;
  head.deceased = true;
  hour();
  assert.equal(partner.role, 'head', 'the partner heads the household');
  assert.ok(firm.owner !== 'resident:' + head.id, 'the firm passes on');
  partner.deceased = true;
  const kids = members(fam.id);
  hour();
  assert.ok(kids.every(k => k.household !== fam.id && k.history?.at(-1)?.includes('lost their family')), 'orphans are taken in');
  const cells = (pool as unknown as { cells: Map<string, { resident: typeof head; lot: number }[]> }).cells;
  const indexed = [...cells.values()].flat();
  assert(!indexed.some(e => e.resident === head || e.resident === partner), 'departed parents left the street index');
  for (const kid of kids) {
    const home = census.households[kid.household - 1].lot;
    assert.deepEqual(indexed.filter(e => e.resident === kid).map(e => e.lot), [home], 'child indexed only at new home');
  }
  // The years turn.
  const teen = census.residents.find(r => r.age === 17 && !r.deceased && !census.households[r.household - 1].gone)!;
  const before = census.residents.length, old = census.residents.filter(r => (r.age ?? 0) >= 80 && !r.deceased).length;
  for (let y = 0; y < 3; y++) { w.gameDay += RULES.yearDays; hour(); }
  assert.equal(teen.age, 20, 'everyone ages');
  assert.ok(teen.profession && teen.profession !== 'child', 'school leavers go to work or look for it');
  const babies = census.residents.length - before;
  assert.ok(babies > 20 && census.residents.slice(before).every(b => b.age! <= 2 && b.identity?.name), 'babies are born, named');
  const gone = census.residents.filter(r => r.deceased && r.history?.at(-1)?.includes('died, aged')).length;
  assert.ok(gone > 0 && old > 0, 'the old pass on');
  console.log(`${regulars.length} with habits; a grudge, a ripple, three years: ${babies} babies, ${gone} deaths of old age.`);
} finally { rmSync(dir, { recursive: true, force: true }); }
