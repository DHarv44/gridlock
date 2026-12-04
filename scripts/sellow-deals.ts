// Players selling to players in the property app (server game/sellowDeals.ts): an owner lists a home
// and a property at their price, another player's offers hold their money, turned down it goes
// back, accepted the place changes hands and the money moves; offers run out; money owed to a
// player who's away waits for them. `npx tsx scripts/sellow-deals.ts`
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SellowListing } from '../src/shared/protocol';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-deals-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
try {
  const room = new Room('DEAL', RULES.citySeed);
  room.stop();
  const w = room.world;
  type Sent = { t: string; list?: SellowListing[]; kind?: string; text?: string; from?: string; body?: string };
  const join = (name: string) => {
    const sent: Sent[] = [];
    const conn = { send: (s: string) => sent.push(JSON.parse(s)), close() {} };
    const pl = room.join(name, conn);
    room.stop();
    if (typeof pl === 'string') throw Error(pl);
    return { pl, sent, conn, app: () => sent.filter(m => m.t === 'sellow').at(-1)!.list! };
  };
  const a = join('Seller'), b = join('Buyer');
  const say = (who: typeof a, m: Record<string, unknown>) => { room.onMessage(who.pl, { t: 'sellow', ...m } as never); return who.sent.at(-1)!; };
  // The seller buys a home off the market and lists it at their price.
  say(a, { op: 'list' });
  const listed = a.app().find(l => l.key.startsWith('home:') && l.close === 'app')!;
  a.pl.bank = listed.price;
  say(a, { op: 'buy', key: listed.key });
  assert.equal(a.pl.bank, 0, 'bought');
  // (A bought home is a new household on the census: a new key.)
  const home = a.app().find(l => l.key.startsWith('home:') && l.mine)!;
  say(a, { op: 'ask', key: home.key, amount: 250000 });
  assert.equal(a.app().find(l => l.key === home.key)!.ask, 250000, 'listed at their price');
  assert.match(String(say(b, { op: 'ask', key: home.key, amount: 1 }).text), /isn't yours/, 'only the owner lists it');
  // The buyer offers: the money's held; turned down, it comes back.
  b.pl.bank = 300000; b.pl.cash = 0;
  say(b, { op: 'list' });
  const seen = b.app().find(l => l.key === home.key)!;
  assert.equal(seen.close, 'offer', 'others make offers');
  say(b, { op: 'offer', key: home.key, amount: 200000 });
  assert.equal(b.pl.bank, 100000, 'offer money held');
  assert.ok(a.sent.some(m => m.t === 'text' && /offers \$200,000/.test(m.body ?? '')), 'the owner gets a text');
  const first = a.app().find(l => l.key === home.key)!.offers![0];
  say(a, { op: 'decline', id: first.id });
  assert.equal(b.pl.bank, 300000, 'turned down: money back');
  // A better offer, accepted: the home's the buyer's, the money the seller's.
  say(b, { op: 'offer', key: home.key, amount: 240000 });
  const second = a.app().find(l => l.key === home.key)!.offers![0];
  say(a, { op: 'accept', id: second.id });
  assert.equal(room.housing!.ownerOf(Number(home.key.slice(5))), b.pl.ownerKey, 'the buyer owns it');
  assert.equal(a.pl.bank, 240000, 'the seller is paid');
  assert.equal(b.pl.bank, 60000);
  assert.ok(!a.app().some(l => l.key === home.key && l.mine), 'gone from the seller\'s');
  // A property bought at its door, sold the same way.
  const prop = w.city.properties[0];
  room.econ.owners.set(prop.id, a.pl.ownerKey); a.pl.owned.push(prop.id);
  say(a, { op: 'ask', key: 'prop:' + prop.id, amount: 90000 });
  b.pl.bank = 90000;
  say(b, { op: 'offer', key: 'prop:' + prop.id, amount: 90000 });
  say(a, { op: 'list' });
  say(a, { op: 'accept', id: a.app().find(l => l.key === 'prop:' + prop.id)!.offers![0].id });
  assert.equal(room.econ.owners.get(prop.id), b.pl.ownerKey, 'property changed hands');
  assert.ok(b.pl.owned.includes(prop.id) && !a.pl.owned.includes(prop.id), 'their owned lists follow');
  // Offers run out.
  say(b, { op: 'ask', key: 'prop:' + prop.id, amount: 120000 });
  a.pl.bank = 100000;
  say(a, { op: 'offer', key: 'prop:' + prop.id, amount: 100000 });
  const held = a.pl.bank;
  w.gameDay += 2; room.deals.update();
  assert.equal(a.pl.bank, held + 100000, 'an offer out of date goes back');
  // Money owed to someone away waits for them.
  a.pl.bank = 50000;
  say(a, { op: 'offer', key: 'prop:' + prop.id, amount: 50000 });
  room.leave(a.pl);
  say(b, { op: 'list' });
  say(b, { op: 'decline', id: b.app().find(l => l.key === 'prop:' + prop.id)!.offers![0].id });
  assert.deepEqual(room.deals.save().due, [[a.pl.ownerKey, 50000]], 'owed while they\'re away');
  const back = join('Seller'), before = back.pl.bank;
  room.deals.update();
  assert.equal(room.deals.save().due.length, 0, 'paid when they\'re back');
  assert.equal(back.pl.bank, before + 50000);
  console.log('Listed, offered, declined, accepted (a home and a property), expired, and paid back after being away.');
} finally { rmSync(dir, { recursive: true, force: true }); }
