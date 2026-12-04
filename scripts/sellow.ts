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
  const sent: { t: string; list?: SellowListing[]; kind?: string; text?: string }[] = [];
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
