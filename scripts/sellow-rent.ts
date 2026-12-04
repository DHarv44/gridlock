// Renting homes in the property app (server game/rentals.ts): the market has homes for rent from the
// start; an owner lets theirs, a player rents it (first day from the bank, paid to the owner), lives
// there (homesOf) but can't sell it; rent falls due each midnight; behind with it they're texted,
// far enough behind they're evicted and it's up for rent again; a tenant away pays when they're
// back; moving out of a market home puts it back on the market. `npx tsx scripts/sellow-rent.ts`
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SellowListing } from '../src/shared/protocol';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-rent-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
try {
  const room = new Room('RENT', RULES.citySeed);
  room.stop();
  const w = room.world, housing = room.housing!, rentals = room.rentals!;
  type Sent = { t: string; list?: SellowListing[]; text?: string; body?: string };
  const join = (name: string) => {
    const sent: Sent[] = [];
    const pl = room.join(name, { send: (s: string) => sent.push(JSON.parse(s)), close() {} });
    room.stop();
    if (typeof pl === 'string') throw Error(pl);
    return { pl, sent, app: () => sent.filter(m => m.t === 'sellow').at(-1)!.list! };
  };
  const a = join('Landlord'), b = join('Tenant');
  const say = (who: typeof a, m: Record<string, unknown>) => { room.onMessage(who.pl, { t: 'sellow', ...m } as never); return who.sent.at(-1)!; };
  const texts = (who: typeof a, re: RegExp) => who.sent.filter(m => m.t === 'text' && re.test(m.body ?? '')).length;
  rentals.update(); // its clock starts
  const midnight = () => { w.gameDay++; rentals.update(); };

  // The market has homes for rent from the start, as well as for sale.
  say(b, { op: 'list' });
  const forRent = b.app().filter(l => l.rent !== undefined && !l.owner);
  const forSale = b.app().filter(l => l.key.startsWith('home:') && l.close === 'app');
  assert.ok(forRent.length > 10 && forSale.length > 10, `market homes to rent (${forRent.length}) and buy (${forSale.length})`);
  assert.ok(forRent.every(l => l.close === ''), 'a home for rent isn\'t bought');

  // The landlord buys a home and lets it.
  say(a, { op: 'list' });
  a.pl.bank = forSale[0].price;
  say(a, { op: 'buy', key: forSale[0].key });
  const home = a.app().find(l => l.key.startsWith('home:') && l.mine)!, id = Number(home.key.slice(5));
  say(a, { op: 'letout', key: home.key, amount: 500 });
  assert.equal(a.app().find(l => l.key === home.key)!.rent, 500, 'let at their rent');
  assert.match(String(say(b, { op: 'letout', key: home.key, amount: 1 }).text), /isn't your home/, 'only the owner lets it');

  // The tenant rents it: the first day from their bank, to the landlord.
  b.pl.bank = 400;
  assert.match(String(say(b, { op: 'rent', key: home.key }).text), /\$500 in the bank/, 'needs the first day');
  b.pl.bank = 1000; a.pl.bank = 0;
  say(b, { op: 'rent', key: home.key });
  assert.equal(b.pl.bank, 500); assert.equal(a.pl.bank, 500, 'first day paid to the landlord');
  assert.deepEqual(housing.homesOf(b.pl.ownerKey).map(h => h.id), [id], 'the tenant lives there');
  assert.equal(housing.homesOf(a.pl.ownerKey).length, 0, 'the landlord doesn\'t, while it\'s let');
  const seen = b.app().find(l => l.key === home.key)!;
  assert.ok(seen.renting && seen.tenantRent === 500 && seen.sell === undefined, 'renting, not theirs to sell');
  assert.match(String(say(b, { op: 'sell', key: home.key }).text), /isn't your home/, 'a tenant can\'t sell it');
  assert.equal(a.app().find(l => l.key === home.key)!.tenant, 'Tenant', 'the landlord sees who rents it');

  // Rent falls due at midnight, paid from the bank.
  midnight();
  assert.equal(b.pl.bank, 0); assert.equal(a.pl.bank, 1000, 'a day\'s rent paid');
  // Behind with it: texted, then evicted.
  midnight();
  assert.equal(texts(b, /rent is \$500 behind/), 1, 'texted when behind');
  midnight();
  assert.ok(housing.homesOf(b.pl.ownerKey).length, 'two days behind: still there');
  midnight();
  assert.equal(housing.homesOf(b.pl.ownerKey).length, 0, `${RULES.listings.rent.evictDays} days behind: evicted`);
  assert.equal(texts(b, /been evicted/), 1);
  assert.equal(housing.homes().find(h => h.id === id)!.rent, 500, 'up for rent again at the landlord\'s rent');
  assert.equal(housing.homesOf(a.pl.ownerKey).length, 1, 'the landlord has it back');

  // A tenant away pays when they're back.
  b.pl.bank = 500;
  say(b, { op: 'rent', key: home.key });
  room.leave(b.pl);
  const before = a.pl.bank;
  midnight();
  assert.equal(a.pl.bank, before, 'nothing paid while they\'re away');
  const back = join('Tenant');
  back.pl.bank = 2000;
  w.gameMinutes = (w.gameMinutes + 60) % 1440; rentals.update();
  assert.equal(back.pl.bank, 1500, 'taken when they\'re back');
  assert.equal(a.pl.bank, before + 500, 'and paid to the landlord');
  // Moving out: it's the landlord's to let again.
  say(back, { op: 'leave', key: home.key });
  assert.equal(housing.homesOf(back.pl.ownerKey).length, 0, 'moved out');

  // A market home rented and left goes back on the market.
  const m = forRent[0], mid = Number(m.key.slice(5));
  back.pl.bank = 10000;
  say(back, { op: 'rent', key: m.key });
  assert.ok(housing.homes().find(h => h.id === mid)!.tenant, 'rented from the market');
  say(back, { op: 'leave', key: m.key });
  const after = housing.homes().find(h => h.id === mid)!;
  assert.ok(!after.tenant && (after.forSale || after.rent !== undefined), 'back on the market');
  console.log(`Market rentals ${forRent.length}; let, rented, paid, fell behind, evicted, paid on return, moved out.`);
} finally { rmSync(dir, { recursive: true, force: true }); }
