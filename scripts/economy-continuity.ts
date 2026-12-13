// A read cannot hire people, and reopening a city cannot sell scenery or raid a payroll.
import assert from 'node:assert/strict';
import { Room } from '../src/server/room';
import { closedCircuitLot } from '../src/server/game/circuitAddresses';
import { assignEmployers, employerBatch, dailyNet, staffOf } from '../src/server/game/firms';
import { inspectBuilding } from '../src/server/game/inspection';
import { newU, placeIn } from '../src/server/game/items/gear';
import { homeDoor } from '../src/server/game/housing';
import { loadRoom, saveRoom } from './saveStore';

const seed = 1337;
const room = new Room('BOOK', seed);
room.stop();
const { census: c, world: w } = room;
const closed = w.city.lots.filter(l => closedCircuitLot(w.city, l.id));
assert.equal(closed.length, 4);
const blocked = (lot: number) => closed.some(l => l.id === lot);
assert(!c.addresses.some(a => blocked(a.lot) && (a.homes || a.jobs)));
assert(!c.households.some(h => blocked(h.lot)));
assert(!c.firms!.some(f => blocked(f.lot)));
assert(!c.residents.some(r => r.job && blocked(r.job.lot)));

const player = room.join('Owner', { send() {}, close() {} });
room.stop();
if (typeof player === 'string') throw Error(player);
player.bank = 1_000_000;
const staff = staffOf(c);
const firm = c.firms!.find(f => f.owner === 'company' && staff.get(f.id)!.some(r => !r.job!.role))!;
const worker = staff.get(firm.id)!.find(r => !r.job!.role)!;
const other = c.firms!.find(f => f.lot !== firm.lot && w.city.lots[f.lot].building)!;
const rect = w.city.lots[other.lot].rect, observer = w.peds.get(player.pid)!;
observer.body.x = rect.x0;
observer.body.y = rect.y0;
delete worker.job!.firm;
const jobs = () => c.residents.map(r => [r.job?.lot, r.job?.firm]);
const before = jobs();
for (let i = 0; i < 2; i++) {
  assert(inspectBuilding(w, c, other.lot, observer, () => undefined));
  room.firms.list(player);
}
assert.deepEqual(jobs(), before);
assignEmployers(c, [worker]);
assert(worker.job!.firm);
// Two families arriving separately should see the preceding hires in the same hour.
const suites = [{ ...firm, id: 1 }, { ...firm, id: 2 }];
const hire = employerBatch({ ...c, residents: [], firms: suites });
const arrivals = [1, 2, 3].map(id => ({ ...worker, id, job: { ...worker.job!, firm: undefined as number | undefined } }));
hire(arrivals.slice(0, 1));
hire(arrivals.slice(1));
assert.deepEqual(arrivals.map(r => r.job.firm), [1, 2, 1]);
assert.equal(room.firms.buy(player, firm.id), null);

// Even a stale listing cannot charge the player for a closed building.
const home = c.households.find(h => h.sale)!;
const original = home.lot, balance = player.bank;
home.lot = closed[0].id;
assert(!room.housing!.homes().some(h => h.id === home.id));
assert(room.housing!.buy(player, home.id));
home.let = { rent: 100, since: 0 };
assert(room.rentals!.act(player, 'rent', home.id));
assert.equal(player.bank, balance);
delete home.let;
home.lot = original;
assert.equal(room.housing!.buy(player, home.id), null);
const owned = room.housing!.homesOf(player.ownerKey)[0];
const stash = player.ownerKey + '|h' + owned.id;
placeIn([room.items.stashes.get(stash)], { u: newU(), i: 0, n: 1, bought: true });
await room.persist();

// Stage a pre-repair contract, a staffed business and a vacant clerk shift.
const save = loadRoom('BOOK')!, old = save.census!;
const contract = old.households[owned.id - 1];
contract.lot = closed[0].id;
contract.tenant = { key: 'guest:tenant', owed: 25, rent: 100 };
const target = old.firms![firm.id - 1];
target.lot = closed[1].id;
const people = old.residents.filter(r => r.job?.firm === target.id);
for (const p of people) p.job!.lot = target.lot;
const clerk = old.residents.find(r => r.job?.role === 'clerk')!;
const shift = clerk.job!;
clerk.job = null;
old.addresses.find(a => a.lot === target.lot)!.jobs = people.length;
old.addresses.find(a => a.lot === contract.lot)!.homes = 1;
saveRoom('MEND', save);

let destination: number | undefined;
for (let pass = 0; pass < 2; pass++) {
  const loaded = new Room('MEND', seed, undefined, undefined, undefined, true);
  loaded.stop();
  const { census, world } = loaded, h = census.households[contract.id - 1];
  destination ??= h.lot;
  assert.equal(h.lot, destination);
  assert(!blocked(h.lot));
  assert.equal(h.owner, contract.owner);
  assert.equal(h.paid, contract.paid);
  assert.deepEqual(h.tenant, contract.tenant);
  assert(loaded.items.stashes.has(stash));
  const entrance = world.city.interiors.find(i => i.place.lot === h.lot && i.layout === 'flats')!.place;
  assert.deepEqual(homeDoor(world, h), { x: entrance.x, y: entrance.y });
  const active = census.households.filter(x => !x.gone);
  assert.equal(new Set(active.map(x => x.lot + '/' + x.unit)).size, active.length);
  const business = census.firms![target.id - 1];
  assert(!blocked(business.lot));
  assert.equal(business.player, target.player);
  const employees = staffOf(census).get(target.id)!;
  assert.deepEqual(employees.map(p => p.id), people.map(p => p.id));
  assert.equal(dailyNet(business, employees), dailyNet(target, people));
  const filled = () => census.residents.some(r => r.job?.role === 'clerk' &&
    r.job.lot === shift.lot && r.job.start === shift.start);
  assert(!filled(), 'no clerk recruitment during load');
  await loaded.persist();
  if (pass === 1) {
    const visitor = loaded.join('Visitor', { send() {}, close() {} });
    loaded.stop();
    assert.notEqual(typeof visitor, 'string');
    for (let i = 0; i < 60 && !filled(); i++) loaded.tick();
    assert(filled(), 'the vacancy is staffed during play');
    assert.deepEqual(staffOf(census).get(target.id)!.map(p => p.id), people.map(p => p.id));
  }
}
console.log('Read-only inspections, closed-site migration, ownership, lease, stash and payroll passed across two reloads');
