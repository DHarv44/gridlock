// Audit regressions without a game world: real filesystem/HTTP streams, a socket stand-in and storage.
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createServer, get } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { WebSocket } from 'ws';
import { staticFile, pipeFile } from '../src/server/httpFiles';
import { MAX_SOCKET_BUFFER, socketConnection } from '../src/server/socketSafety';
import { RoomAdmission, roomLimits } from '../src/server/roomAdmission';
import { carryOver, CHARACTER_KEY, mergeProgress } from '../src/client/lobby/characterPersistence';
import type { CharacterProgress, CharacterSave } from '../src/shared/packs/characters';

class Socket extends EventEmitter {
  readonly OPEN = 1;
  readyState = 1;
  bufferedAmount = 0;
  terminated = 0;
  sent: string[] = [];
  sendError?: Error;
  send(data: string, done?: (error?: Error) => void): void { this.sent.push(data); done?.(this.sendError); }
  terminate(): void { this.terminated++; this.readyState = 3; this.emit('close'); }
  close(): void { this.readyState = 3; this.emit('close'); }
}
const socket = () => { const ws = new Socket(); return { ws, conn: socketConnection(ws as unknown as WebSocket) }; };
{
  const { ws, conn } = socket();
  conn.send('snapshot'); conn.send('save');
  assert.deepEqual(ws.sent, ['snapshot', 'save']);
  ws.bufferedAmount = MAX_SOCKET_BUFFER - 2;
  conn.send('three');
  assert.equal(ws.terminated, 1, 'backlog disconnects rather than skipping and continuing');
  ws.bufferedAmount = 0;
  conn.send('later delta');
  assert.deepEqual(ws.sent, ['snapshot', 'save']);
  ws.emit('error', new Error('late error after overload'));
  assert.equal(ws.terminated, 1);
}
{
  const { ws, conn } = socket();
  ws.bufferedAmount = MAX_SOCKET_BUFFER - 3;
  conn.send('💡');
  assert.equal(ws.terminated, 1, 'backlog counts UTF-8 bytes, not characters');
}
{
  const { ws, conn } = socket();
  ws.sendError = new Error('simulated asynchronous send failure');
  conn.send('save'); conn.send('ignored');
  assert.equal(ws.terminated, 1);
  assert.equal(ws.sent.length, 1);
  const other = socket();
  other.conn.send('still healthy');
  assert.equal(other.ws.terminated, 0);
  assert.deepEqual(other.ws.sent, ['still healthy']);
  other.conn.close();
}
{
  const { ws, conn } = socket();
  ws.send = () => { throw new Error('simulated synchronous send failure'); };
  assert.doesNotThrow(() => conn.send('save'));
  assert.equal(ws.terminated, 1);
  const bad = socket();
  assert.doesNotThrow(() => bad.ws.emit('error', new Error('simulated protocol failure')));
  assert.equal(bad.ws.terminated, 1);
}
console.log('PASS socket error isolation and fail-closed backpressure');

const limits = { maxRooms: 3, maxStartingRooms: 2, opensPerMinute: 3, opensPerPeerPerMinute: 2 };
{
  const a = new RoomAdmission(limits);
  assert.match(a.admit('a', 3, 0, 0)!, /capacity/);
  assert.match(a.admit('a', 0, 2, 0)!, /starting/);
  assert.equal(a.admit('a', 0, 0, 0), null);
  assert.equal(a.admit('a', 1, 0, 1), null);
  assert.match(a.admit('a', 1, 0, 2)!, /connection address/);
  assert.equal(a.admit('b', 1, 0, 3), null);
  assert.match(a.admit('c', 1, 0, 4)!, /too many/);
  assert.equal(a.admit('a', 1, 0, 60_001), null, 'window expires and rejected requests spend no quota');
}
assert.deepEqual(roomLimits({}), { maxRooms: 8, maxStartingRooms: 2, opensPerMinute: 12, opensPerPeerPerMinute: 4 });
for (const value of ['0', 'NaN', '-1', '1.5', '9007199254740992']) assert.equal(roomLimits({ GRIDLOCK_MAX_ROOMS: value }).maxRooms, 8);
assert.equal(roomLimits({ GRIDLOCK_MAX_ROOMS: '5' }).maxRooms, 5);
assert.equal(roomLimits({ GRIDLOCK_MAX_STARTING_ROOMS: '1' }).maxStartingRooms, 1);
console.log('PASS total, concurrent-start, global-rate and peer-rate room limits');

const dir = mkdtempSync(join(tmpdir(), 'gridlock-audit-'));
try {
  const root = join(dir, 'dist'), sibling = join(dir, 'dist-backup');
  mkdirSync(root); mkdirSync(sibling);
  writeFileSync(join(root, 'index.html'), 'game');
  writeFileSync(join(root, 'audio.wav'), '0123456789');
  writeFileSync(join(sibling, 'canary.txt'), 'not public');
  assert.equal(staticFile(root, '/index.html'), join(root, 'index.html'));
  assert.equal(staticFile(root, '/..%2fdist-backup%2fcanary.txt'), null);
  assert.equal(staticFile(root, '/%2e%2e%2fdist-backup%2fcanary.txt'), null);
  assert.equal(staticFile(root, '/../private.txt'), null);
  assert.equal(staticFile(root, '/route-that-does-not-exist'), join(root, 'route-that-does-not-exist'));
  assert.throws(() => staticFile(root, '/%ZZ'), URIError);
  // Directory junctions avoid requiring Windows developer mode for symlink creation.
  symlinkSync(sibling, join(root, 'external'), process.platform === 'win32' ? 'junction' : 'dir');
  symlinkSync(root, join(dir, 'linked-dist'), process.platform === 'win32' ? 'junction' : 'dir');
  assert.equal(staticFile(root, '/external/canary.txt'), null);
  assert.ok(staticFile(join(dir, 'linked-dist'), '/index.html'));
  console.log('PASS static path containment, URL decoding and external symlinks');

  const server = createServer((req, res) => {
    if (req.url === '/health') { res.end('ok'); return; }
    if (req.url === '/missing') { pipeFile(res, join(root, 'missing.wav')); return; }
    pipeFile(res, join(root, 'audio.wav'), req.url === '/range' ? { start: 2, end: 5 } : undefined);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  const request = (path: string) => new Promise<string>((resolve, reject) => {
    const req = get(`http://127.0.0.1:${address.port}${path}`, (res) => {
      let text = '';
      res.setEncoding('utf8'); res.on('data', (d: string) => { text += d; });
      res.on('end', () => resolve(text)); res.on('error', reject);
    });
    req.on('error', reject);
    req.setTimeout(5000, () => req.destroy(new Error('HTTP test timed out')));
  });
  try {
    assert.equal(await request('/full'), '0123456789');
    assert.equal(await request('/range'), '2345');
    await assert.rejects(request('/missing'));
    assert.equal(await request('/health'), 'ok', 'a missing stream does not stop the HTTP server');
    assert.equal(await request('/full'), '0123456789', 'later streams still work');
  } finally { await new Promise<void>((resolve, reject) => server.close((e) => e ? reject(e) : resolve())); }
  console.log('PASS full/range streaming and missing-file error isolation');
} finally { rmSync(dir, { recursive: true, force: true }); }

const OLD = 'gridlock.characters.v2', CARRIED = 'gridlock.characters.v2.carried';
class StorageStub {
  readonly data = new Map<string, string>();
  failKey = '';
  getItem(key: string): string | null { return this.data.get(key) ?? null; }
  setItem(key: string, value: string): void {
    if (key === this.failKey) throw new Error('simulated quota failure');
    this.data.set(key, value);
  }
}
const character = (id: string): CharacterSave => ({ id, name: id, universe: 'bayhaven', look: {} as CharacterSave['look'], created: 1, lastPlayed: 1, cash: 50, bank: 0, garage: [], felonies: {}, deaths: 0, respect: {} });
const clean = (c: CharacterSave): CharacterSave => ({ ...c });
{
  const s = new StorageStub();
  s.data.set(OLD, JSON.stringify([character('Legacy')]));
  s.data.set(CHARACTER_KEY, JSON.stringify([character('Current')]));
  s.failKey = CHARACTER_KEY;
  assert.throws(() => carryOver(s, clean), /quota/);
  assert.equal(s.getItem(CARRIED), null);
  assert.equal(JSON.parse(s.getItem(OLD)!)[0].id, 'Legacy');
  s.failKey = '';
  carryOver(s, clean);
  assert.deepEqual(JSON.parse(s.getItem(CHARACTER_KEY)!).map((c: CharacterSave) => c.id), ['Current', 'Legacy']);
  assert.equal(s.getItem(CARRIED), '1');
  s.data.set(CHARACTER_KEY, '[]');
  carryOver(s, clean);
  assert.equal(s.getItem(CHARACTER_KEY), '[]', 'completed migration never resurrects deleted characters');
}
{
  const s = new StorageStub();
  s.data.set(OLD, JSON.stringify([character('Legacy')]));
  s.failKey = CARRIED;
  assert.throws(() => carryOver(s, clean), /quota/);
  assert.equal(JSON.parse(s.getItem(CHARACTER_KEY)!).length, 1);
  s.failKey = '';
  carryOver(s, clean);
  assert.equal(JSON.parse(s.getItem(CHARACTER_KEY)!).length, 1, 'retry after marker failure deduplicates');
}
{
  const s = new StorageStub();
  s.data.set(OLD, '{broken');
  assert.throws(() => carryOver(s, clean));
  assert.equal(s.getItem(CARRIED), null);
  s.data.set(OLD, JSON.stringify([character('Repaired')]));
  s.data.set(CHARACTER_KEY, '{}');
  assert.throws(() => carryOver(s, clean), /not a list/);
  assert.equal(s.getItem(CHARACTER_KEY), '{}', 'invalid destination is not overwritten');
  assert.equal(s.getItem(CARRIED), null);
  s.data.set(CHARACTER_KEY, '[]');
  carryOver(s, clean);
  assert.equal(JSON.parse(s.getItem(CHARACTER_KEY)!)[0].id, 'Repaired');
}
console.log('PASS migration write ordering, repair/retry, deduplication and deletion preservation');
{
  const c = character('Progress');
  const p: CharacterProgress = { cash: 100, bank: 200, garage: [], felonies: {}, deaths: 0, respect: {}, tack: [{ id: 'saddle', colour: 1 }], groom: true };
  mergeProgress(c, p, 123);
  const reloaded = JSON.parse(JSON.stringify(c)) as CharacterSave;
  assert.deepEqual(reloaded.tack, p.tack);
  assert.equal(reloaded.groom, true);
  assert.equal(reloaded.lastPlayed, 123);
  p.tack![0].colour = 2;
  assert.equal(c.tack![0].colour, 1, 'progress does not alias the received equipment array');
  const { tack, groom, ...older } = p;
  mergeProgress(reloaded, older);
  assert.equal(reloaded.groom, true, 'older messages leave optional progress alone');
  assert.equal(reloaded.tack!.length, 1);
  mergeProgress(reloaded, { ...older, tack: [], groom: false });
  assert.deepEqual(reloaded.tack, []);
  assert.equal(reloaded.groom, false);
}
console.log('PASS equipment persistence, backward compatibility and explicit clearing');

// The menu and title screen use NEWS; a re-export of the archive omits newer CHANGELOG entries.
{
  const { CHANGELOG, NEWS } = await import('../src/client/changelog');
  assert.ok(CHANGELOG.length > 0);
  assert.equal(NEWS.length, CHANGELOG.length, 'displayed news includes every update');
  assert.deepEqual(NEWS, [...CHANGELOG.filter((e) => e.pinned), ...CHANGELOG.filter((e) => !e.pinned)],
    'displayed news uses the complete changelog and keeps pinned updates first');
  assert.ok(NEWS.slice(0, 24).includes(CHANGELOG[0]), 'the newest update is visible in What\'s new');
}
console.log('PASS latest patch-note visibility and pinned news ordering');
