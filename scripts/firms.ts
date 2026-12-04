// Firms (server firms.ts, firmBook.ts): workplaces hold businesses with owners and staff; a player
// buys one on the phone, the staff stay on as their employees, payroll settles at midnight, unpaid
// staff walk out, gangs won't sell, and a sold firm goes back to a holding company.
// `npx tsx scripts/firms.ts`
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-firms-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { staffOf, firmPrice } = await import('../src/server/game/firms');
const { inspectBuilding } = await import('../src/server/game/inspection');
try {
  const room = new Room('FIRM', RULES.citySeed);
  room.stop();
  const { census } = room, w = room.world, firms = census.firms!;
  assert.ok(firms.length > 100, 'the workplaces have businesses');
  const staff = staffOf(census);
  const lots = new Map<number, number>();
  for (const f of firms) lots.set(f.lot, (lots.get(f.lot) ?? 0) + 1);
  assert.ok([...lots.values()].some(n => n > 1), 'a building can hold several');
  assert.ok(firms.some(f => f.owner === 'company') && firms.some(f => f.owner.startsWith('resident:')), 'owned by residents and companies');
  for (const f of firms) assert.ok(staff.get(f.id)!.every(r => r.job!.lot === f.lot && r.job!.firm === f.id));
  const withFirm = new Set(firms.map(f => f.lot));
  assert.ok(census.residents.filter(r => r.job && !r.job.role && withFirm.has(r.job.lot)).every(r => r.job!.firm), 'every worker is on a firm\'s books');
  // The building says who's in it and who owns them.
  const shared = firms.find(f => lots.get(f.lot)! > 1)!;
  const door = w.city.lots[shared.lot].door ?? { x: (w.city.lots[shared.lot].rect.x0 + w.city.lots[shared.lot].rect.x1) / 2, y: (w.city.lots[shared.lot].rect.y0 + w.city.lots[shared.lot].rect.y1) / 2 };
  const info = inspectBuilding(w, census, shared.lot, { body: door, vehicle: 0 } as never, () => undefined)!;
  assert.ok(info.rows.some(([k, v]) => k === 'Suite ' + shared.suite && v.startsWith(shared.name)), 'inspection lists each suite\'s firm');
  // A player buys one on the phone (the property app, game/sellow.ts).
  const sent: { t: string; list?: { key: string; close: string; mine?: boolean }[]; from?: string; body?: string }[] = [];
  const pl = room.join('Owner', { send: (s: string) => sent.push(JSON.parse(s)), close() {} });
  room.stop();
  if (typeof pl === 'string') throw Error(pl);
  const app = () => sent.filter(m => m.t === 'sellow').at(-1)!.list!.filter(l => l.key.startsWith('firm:'));
  room.onMessage(pl, { t: 'sellow', op: 'list' });
  const listed = app();
  assert.ok(listed.length >= 10 && listed.every(f => f.close === 'app'), 'firms for sale near you');
  const target = firms.find(f => 'firm:' + f.id === listed[0].key)!, people = staff.get(target.id)!;
  const price = firmPrice(target, people);
  pl.bank = price + 500; pl.cash = 0;
  room.onMessage(pl, { t: 'sellow', op: 'buy', key: 'firm:' + target.id });
  assert.equal(target.player, pl.ownerKey, 'bought');
  assert.equal(pl.bank, 500);
  assert.deepEqual(staffOf(census).get(target.id), people, 'the staff stay on');
  assert.ok(app().some(f => f.key === 'firm:' + target.id && f.mine), 'the app shows it as yours');
  // A day of business: payroll at midnight.
  const hour = () => { w.gameMinutes = (w.gameMinutes + 60) % 1440; room.firms.update(); };
  w.gameMinutes = 0; room.firms.update();
  for (let i = 0; i < 24; i++) hour();
  const payroll = sent.filter(m => m.t === 'text' && m.from === 'Payroll');
  assert.ok(payroll.at(-1)!.body!.includes(target.name), 'the payroll reports the day');
  assert.notEqual(pl.bank, 500, 'the day\'s books settle into the bank');
  // Wages that can't be paid: staff walk out.
  pl.bank = 0; pl.cash = 0;
  for (let i = 0; i < 23; i++) hour();
  target.ledger = { revenue: 0, wages: 1_000_000 };
  hour();
  assert.ok(staffOf(census).get(target.id)!.length < people.length, 'unpaid staff walk out');
  // Gangs don't sell; a sold firm goes to a holding company.
  const gang = firms.find(f => f.owner.startsWith('gang:'));
  if (gang) { room.onMessage(pl, { t: 'sellow', op: 'buy', key: 'firm:' + gang.id }); assert.equal(gang.player, undefined, 'gangs won\'t sell'); }
  room.onMessage(pl, { t: 'sellow', op: 'sell', key: 'firm:' + target.id });
  assert.ok(!target.player && target.owner === 'company' && pl.bank > 0, 'sold back');
  console.log(`${firms.length} firms in ${lots.size} workplaces; bought for $${price.toLocaleString('en-US')}, payroll, a walkout and a sale passed.`);
} finally { rmSync(dir, { recursive: true, force: true }); }
