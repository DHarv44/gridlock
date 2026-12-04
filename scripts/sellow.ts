// The property app (server game/sellow.ts): one list of the town's homes, firms, door-bought
// properties and grounds, each once, placed and priced; the app buys what sells on it and sends the
// rest to the property. (Buying and selling homes and firms: scripts/housing.ts, scripts/firms.ts.)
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
  const sent: { t: string; list?: SellowListing[]; trends?: number[][]; kind?: string; text?: string }[] = [];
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
  // A door-bought property isn't bought in the app: it closes in person.
  const visit = list.find(l => l.close === 'visit')!;
  const cash = pl.cash = 10_000_000;
  room.onMessage(pl, { t: 'sellow', op: 'buy', key: visit.key });
  assert.equal(pl.cash, cash, 'nothing paid');
  assert.match(sent.at(-1)!.text ?? '', /in person/, 'told to go there');
  assert.ok(!app().find(l => l.key === visit.key)!.mine, 'still not yours');
  // Nonsense keys are turned away.
  room.onMessage(pl, { t: 'sellow', op: 'buy', key: 'firm:nope' });
  assert.equal(sent.at(-1)!.kind, 'warn');
  console.log('One list, each placed and priced; in-person sales refused in the app.');
} finally { rmSync(dir, { recursive: true, force: true }); }
