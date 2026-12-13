// Bayhaven ranches, saved care and delivery, including both buyer locations.
import assert from 'node:assert/strict';
import { Room } from '../src/server/room';
import { RULES, SERVICES } from '../src/shared/packs';
import { stockStops, offer } from '../src/shared/livestock';
import { verbOf } from '../src/shared/verbs';
import { deterministic } from '../src/server/game/determinism';
deterministic();
function join(room: Room, name: string) {
  const pl = room.join(name, { send() {}, close() {} });
  room.stop();
  if (typeof pl === 'string') throw Error(pl);
  return pl;
}

let room = new Room('HERD', RULES.citySeed), w = room.world;
let owner = join(room, 'Owner'), other = join(room, 'Other');
const stops = stockStops(w.city), ranches = stops.filter(c => !c.buyer);
const auction = stops.find(c => c.buyer === 'auction')!, plant = stops.find(c => c.buyer === 'plant')!;
assert.equal(ranches.length, 2);
assert.ok(auction && plant);
assert.ok(!verbOf('ranch')?.shop, 'tack menu, including ownership, is accessible');
for (const stop of stops) assert.ok(!w.statics.resolveCircle({ x: stop.x, y: stop.y }, 0.4), stop.name);
function trades() {
  for (const ranch of ranches) {
    const posts = [...w.services!.posts.values()].filter(p => p.lot === ranch.lot && p.profession);
    assert.equal(posts.length, 4);
    for (const post of posts) for (const r of post.staff) {
      assert.ok(r && r.job?.post === post.key);
      assert.equal(r.profession, post.profession);
    }
  }
}
trades();
const pen = ranches[0], place = w.city.services[pen.id], specs = SERVICES[place.spec].livestock!;
const go = ({ x, y }: { x: number; y: number }) => Object.assign(w.peds.get(owner.pid)!.body, { x, y });
const herd = () => room.owned.save().find(b => b.place === pen.id)!.herd;
const act = (op: string, kind: string, who = owner, rev = herd()?.revision ?? 0) =>
  room.econ.buy(who, 'livestock', [op, kind, rev].join(':') + (op === 'auction' ? ':' + w.gameDay : ''), pen.id);
const ok = (op: string, kind: string) => assert.equal(act(op, kind), null, op + ' ' + kind);
owner.cash = 0;
owner.bank = SERVICES[place.spec].owned!.price;
go(place.counter!);
assert.equal(room.econ.buy(owner, 'own', '', place.id), null);
assert.ok(act('buy', 'cattle'));
go(pen);
assert.ok(act('buy', 'cattle'), 'insufficient funds');
owner.bank = 20000;
Object.assign(w.peds.get(other.pid)!.body, { x: pen.x, y: pen.y });
assert.ok(act('buy', 'cattle', other));
assert.ok(act('buy', 'unknown'));
w.gameMinutes = 23 * 60;
for (const s of specs) {
  ok('buy', s.kind);
  assert.ok(act('buy', s.kind));
  ok('feed', s.kind);
  assert.ok(act('feed', s.kind));
  ok('clean', s.kind);
  assert.ok(act('plant', s.kind));
}
assert.equal(owner.bank, 20000 - specs.reduce((n, s) => n + s.price + s.feed, 0));
w.gameDay++;
w.gameMinutes = 0;
assert.ok(act('clean', 'cattle'));
ok('clean', 'chickens');
w.gameDay++;
assert.ok(act('auction', 'chickens'), 'unfed birds cannot grow');
for (const s of specs) {
  for (let i = 1; i < s.stages; i++) {
    if (s.kind !== 'chickens') ok('clean', s.kind);
    ok('feed', s.kind);
    w.gameMinutes += s.hours * 60;
  }
}
const bid = offer(specs[0], 'auction', w.gameDay);
assert.ok(room.econ.buy(owner, 'livestock', ['auction', 'cattle', herd()!.revision, w.gameDay - 1].join(':'), pen.id));
ok('auction', 'cattle');
ok('plant', 'sheep');
go(auction);
assert.ok(act('sell', 'cattle'), 'in transit');
const hand = [...w.services!.posts.values()].find(p => p.lot === pen.lot && p.profession === 'ranch_hand')!.staff[0]!;
hand.profession = 'vet'; // simulate a legacy mismatch
const saved = herd();
await room.persist();
room = new Room('HERD', RULES.citySeed);
w = room.world;
owner = join(room, 'Owner');
other = join(room, 'Other');
trades();
assert.deepEqual(herd(), saved);
w.gameDay++;
go(plant);
assert.ok(act('sell', 'cattle'), 'wrong buyer');
const before = owner.cash + owner.bank;
ok('sell', 'sheep');
go(auction);
const rev = herd()!.revision;
ok('sell', 'cattle');
assert.ok(act('sell', 'cattle', owner, rev));
assert.equal(owner.cash + owner.bank, before + bid + specs[1].value);
go(pen);
ok('buy', 'cattle');
room.owned.transfer(pen.id, other.ownerKey);
assert.ok(act('feed', 'cattle'));
assert.ok(herd()?.batches.chickens);
room.owned.release(other.ownerKey);
assert.ok(!room.owned.save().some(b => b.place === pen.id));
console.log('Both ranches, all trades, chores, shipping, reload, sales, transfer and reset passed');
