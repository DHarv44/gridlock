import assert from 'node:assert/strict';
import { useAccountKey } from '../src/client/lobby/account';
import { CHARACTER_KEY } from '../src/client/lobby/characterPersistence';
import { syncCharacters } from '../src/client/lobby/serverCharacters';
import { peerWindow } from '../src/server/peerWindow';
import { character } from './players';

const limit = peerWindow(2, 100, 2);
assert.deepEqual([limit('a', 0), limit('b', 1), limit('a', 2), limit('a', 3), limit('c', 4), limit('c', 101)],
  [false, false, false, true, true, false]);

const c = character('Legacy');
const data = new Map([[CHARACTER_KEY, JSON.stringify([c])]]);
let full = true, closed = true, accepted = false, login = 'GL-ABCD-1234';
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: (k: string) => data.get(k) ?? null,
  setItem(k: string, v: string) {
    if (full && k.startsWith('gridlock.pending')) throw Error('quota');
    data.set(k, v);
  },
} });
useAccountKey('first');
globalThis.fetch = async (url, init) => {
  if (url === '/api/account') return Response.json({ login });
  if (url === '/api/characters/claim') {
    assert.equal(login, 'GL-ABCD-1234');
    assert.deepEqual(JSON.parse(String(init?.body)).characters, [c]);
    if (closed) return Response.json({ error: 'closed' }, { status: 410 });
    return Response.json({ results: [{ id: c.id, result: accepted ? 'claimed' : 'pending' }] });
  }
  return Response.json({ characters: accepted ? [c] : [] });
};
const backup = 'gridlock.pending.v1.bayhaven.' + login;
assert.match((await syncCharacters())!, /storage/);
assert.equal(data.get(CHARACTER_KEY), JSON.stringify([c]));
full = false;
assert.match((await syncCharacters())!, /backed up/);
assert.equal(data.get(backup), JSON.stringify([c]));
closed = false;
login = 'GL-OTHR-9999';
useAccountKey('second');
assert.equal(await syncCharacters(), null);
login = 'GL-ABCD-1234';
useAccountKey('rotated');
assert.match((await syncCharacters())!, /backed up/);
accepted = true;
assert.equal(await syncCharacters(), null);
assert.equal(data.get(backup), '[]');
assert.equal(data.get(CHARACTER_KEY), JSON.stringify([c]));
console.log('Bayhaven backup, quota, closed imports, account isolation, retry and peer expiry passed.');
