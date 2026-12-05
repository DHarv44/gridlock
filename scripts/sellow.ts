// The property app (server game/sellow.ts): one list of the town's homes, firms, door-bought
// properties and grounds, each once, placed and priced; apartments by building, floor and number;
// everything for sale bought in the app. (Selling homes and firms: scripts/housing.ts, scripts/firms.ts.)
// `npx tsx scripts/sellow.ts`
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SellowListing } from '../src/shared/protocol';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-sellow-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
try {
  const room = new Room('SELL', RULES.citySeed);
  room.stop();
  const sent: { t: string; list?: SellowListing[]; trends?: number[][]; kind?: string; text?: string; open?: string; body?: string }[] = [];
  const sent2: unknown[] = [];
  const w = room.world;
  const pl = room.join('Looker', { send: (s: string) => sent.push(JSON.parse(s)), close() {} });
  room.stop();
  if (typeof pl === 'string') throw Error(pl);
  const app = () => sent.filter(m => m.t === 'sellow').at(-1)!.list!;
  room.onMessage(pl, { t: 'sellow', op: 'list' });
  const list = app(), from = (k: string) => list.filter(l => l.key.startsWith(k + ':'));
  assert.equal(new Set(list.map(l => l.key)).size, list.length, 'each listed once');
  assert.ok(from('home').length > 20 && from('firm').length >= 10 && from('prop').length > 0, 'homes, firms and door-bought properties');
  for (const l of list) {
    assert.ok(l.name && l.district && Number.isFinite(l.x) && Number.isFinite(l.y) && l.price > 0, `${l.key} is named, placed and priced`);
    assert.ok(Object.keys(RULES.listings.kinds).includes(l.kind), `${l.key} has a kind the filters know`);
  }
  assert.ok(from('prop').some(l => l.kind === 'business' && l.takings) && from('prop').some(l => l.kind !== 'business'), 'homes and businesses at their doors');
  const grounds = list.filter(l => l.kind === 'grounds');
  // Sellestimate: every listing has one, and its district's history.
  const trends = sent.filter(m => m.t === 'sellow').at(-1)!.trends!;
  assert.ok(list.every(l => l.estimate > 0 && trends[l.di]?.length > 1), 'each has a Sellestimate and a history');
  assert.equal(trends[0].length, RULES.listings.estimate.days, 'a new city\'s markets have a past');
  // Crime in a district brings its values down; a day on, its history has the day.
  const est = room.estimates, home = list.find(l => l.key.startsWith('home:'))!;
  const d = w.map.districtAt(home.x, home.y), before = est.value(100000, d);
  for (let i = 0; i < 20; i++) est.crime('murder', home.x, home.y);
  assert.ok(est.value(100000, d) < before * 0.9, `crime knocks its district down (${before} → ${est.value(100000, d)})`);
  w.gameDay++; est.update();
  room.onMessage(pl, { t: 'sellow', op: 'list' });
  assert.equal(sent.filter(m => m.t === 'sellow').at(-1)!.trends![0].length, RULES.listings.estimate.days, 'still the days kept, the oldest dropped');
  const saved = est.save();
  assert.ok(saved.days.length >= RULES.listings.estimate.days - 1 && saved.crime[d] > 0, 'kept with the room');
  console.log(`${list.length} listings: ${['home', 'firm', 'prop', 'owned', 'zoo'].map(k => `${from(k).length} ${k}`).join(', ')}; ${grounds.length} grounds.`);
  // An apartment says its building, floor and number; no two in a building share one.
  const flats = from('home').filter(l => l.kind === 'flat');
  assert.ok(flats.length && flats.every(l => l.building && l.floor! >= 1 && l.apt?.startsWith(String(l.floor))), 'each apartment has a building, floor and number');
  assert.ok(from('home').filter(l => l.kind === 'house').every(l => l.apt === undefined), 'a house has none');
  const doors = flats.map(l => `${l.building}|${l.district}|${l.apt}`);
  assert.equal(new Set(doors).size, doors.length, 'one apartment to a number');
  // Everything for sale is bought in the app, from across town: a door-bought property, the grounds.
  assert.ok(!list.some(l => (l.close as string) === 'visit'), 'nothing closes in person');
  const last = (t: string) => sent.filter(m => m.t === t).at(-1);
  const buys = [list.find(l => l.key.startsWith('prop:') && l.close === 'app')!, ...['owned', 'zoo'].map(k => from(k).find(l => l.close === 'app')).filter(l => !!l)];
  assert.ok(buys.length >= 2, 'a property and grounds for sale');
  // Without the money, nothing changes hands.
  pl.cash = 0; pl.bank = 0;
  room.onMessage(pl, { t: 'sellow', op: 'buy', key: buys[0].key });
  assert.ok(!app().find(l => l.key === buys[0].key)!.mine && last('msg')?.kind === 'warn', 'too dear: still for sale');
  for (const l of buys) {
    pl.cash = 0; pl.bank = l.price + 5;
    room.onMessage(pl, { t: 'sellow', op: 'buy', key: l.key });
    const now = app().find(x => x.key === l.key)!;
    assert.ok(now.mine && pl.bank === 5, `${l.key} bought in the app, from the bank (${pl.bank})`);
    assert.equal(last('sellow')!.open, l.key, `${l.key}: its page opens`);
    room.onMessage(pl, { t: 'sellow', op: 'buy', key: l.key });
    assert.equal(pl.bank, 5, `${l.key}: not bought twice`);
  }
  // Bought on the phone ends the same as bought at the door: a property is on your profile (its
  // ring on your map) and named its owner's to everyone; a ranch has its staff; a zoo starts its staff.
  const ownersOf = (id: number) => (last('owners')!.list as unknown as [number, string | null][]).find(([i]) => i === id)?.[1];
  const profileOwned = () => (last('profile') as unknown as { p: { owned: number[] } }).p.owned;
  const phoneProp = Number(buys[0].key.split(':')[1]);
  const doorProp = list.find(l => l.key.startsWith('prop:') && l.close === 'app' && l.key !== buys[0].key)!, doorId = Number(doorProp.key.split(':')[1]);
  const place = w.city.properties[doorId], me = w.peds.get(pl.pid)!;
  me.body.x = place.x; me.body.y = place.y;
  pl.cash = doorProp.price; pl.bank = 0;
  assert.equal(room.econ.buy(pl, 'property', '', doorId), null, 'bought another at its door');
  for (const id of [phoneProp, doorId]) {
    assert.ok(pl.owned.includes(id) && room.econ.owners.get(id) === pl.ownerKey && ownersOf(id) === pl.name, `prop:${id}: owned, and everyone's told whose`);
  }
  room.onMessage(pl, { t: 'sellow', op: 'list' });
  assert.ok(profileOwned().includes(phoneProp) && profileOwned().includes(doorId), 'both on your profile (their rings on your map)');
  const ranch = buys.find(l => l.key.startsWith('owned:')), zoo = buys.find(l => l.key.startsWith('zoo:'));
  if (ranch) assert.ok(room.owned.listings().find(o => o.place === Number(ranch.key.split(':')[1]))!.staff > 0, 'the ranch bought on the phone has its staff');
  if (zoo) {
    const book = room.zoos.save().find(z => z.k === Number(zoo.key.split(':')[1]))!;
    assert.ok(book.owner === pl.ownerKey && Object.values(book.staff ?? {}).some(n => n > 0), 'the zoo bought on the phone starts its staff');
  }
  // Two players buying the same listing in the same moment: one owner, one refusal, one payment.
  const q = room.join('Rival', { send: (s: string) => sent2.push(JSON.parse(s)), close() {} });
  room.stop();
  if (typeof q === 'string') throw Error(q);
  const race = list.find(l => l.key.startsWith('prop:') && l.close === 'app' && ![buys[0].key, doorProp.key].includes(l.key))!;
  pl.cash = 0; pl.bank = race.price; q.cash = 0; q.bank = race.price;
  room.onMessage(q, { t: 'sellow', op: 'buy', key: race.key });
  room.onMessage(pl, { t: 'sellow', op: 'buy', key: race.key });
  const raceId = Number(race.key.split(':')[1]);
  assert.ok(room.econ.owners.get(raceId) === q.ownerKey && q.bank === 0 && pl.bank === race.price, 'the first one owns it, and only they paid');
  assert.ok(last('msg')?.kind === 'warn' && !pl.owned.includes(raceId), 'the second is refused');
  // An apartment: it opens on the new home (a new household), and you're told where it is.
  const flat = flats.find(l => l.close === 'app')!;
  pl.cash = 0; pl.bank = flat.price;
  room.onMessage(pl, { t: 'sellow', op: 'buy', key: flat.key });
  const open = last('sellow')!.open!, mine = app().find(l => l.key === open)!;
  assert.ok(open !== flat.key && mine?.mine && mine.apt === flat.apt && mine.building === flat.building, `opens on yours (${open})`);
  const told = last('text')?.body ?? '';
  assert.ok(told.includes(`Apt ${flat.apt}`) && told.includes(flat.building!), `the text says where: ${told}`);
  // A stale list (the home was sold while you looked): said plainly, and a fresh list comes.
  const lists = sent.filter(m => m.t === 'sellow').length;
  room.onMessage(pl, { t: 'sellow', op: 'buy', key: flat.key });
  assert.match(last('msg')?.text ?? '', /just bought/, 'told someone got there first');
  assert.equal(sent.filter(m => m.t === 'sellow').length, lists + 1, 'and the list again');
  // Nonsense keys are turned away.
  room.onMessage(pl, { t: 'sellow', op: 'buy', key: 'firm:nope' });
  assert.equal(last('msg')!.kind, 'warn');
  console.log(`One list, each placed and priced; apartments by floor (e.g. ${told}); ${buys.length + 1} bought in the app.`);
} finally { rmSync(dir, { recursive: true, force: true }); }
