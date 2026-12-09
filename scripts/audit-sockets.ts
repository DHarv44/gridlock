// Real ws transport regressions: malformed clients must not affect a healthy client or HTTP health.
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { WebSocket, WebSocketServer } from 'ws';
import { assetIndex } from '../src/server/assetIndex';
import { socketConnection } from '../src/server/socketSafety';

async function bounded<T>(p: Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  try {
    return await Promise.race([p, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Socket regression timed out')), 5000);
    })]);
  } finally { clearTimeout(timer!); }
}

const server = createServer((_req, res) => res.end('ok'));
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 64 * 1024,
  perMessageDeflate: { threshold: 512, zlibDeflateOptions: { level: 1 }, serverNoContextTakeover: false } });
wss.on('connection', (ws) => {
  const conn = socketConnection(ws);
  ws.on('message', (raw) => conn.send(String(raw)));
});
await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
assert.ok(address && typeof address !== 'string');
const url = `ws://127.0.0.1:${address.port}/ws`;
const clients: WebSocket[] = [];
const connect = async () => {
  const ws = new WebSocket(url);
  clients.push(ws);
  await bounded(once(ws, 'open'));
  return ws;
};
try {
  const healthy = await connect();
  // Exercise a cold worker without relying on any installed assets.
  const source = { id: 'audit', contentDir: 'scripts/empty-catalog-fixture', radio: [] };
  const lookup = assetIndex('stations', source);
  assert.equal(lookup, assetIndex('stations', source), 'concurrent scans must coalesce');
  const reply = bounded(once(healthy, 'message'));
  healthy.send('driving');
  assert.equal(String((await reply)[0]), 'driving');
  assert.deepEqual(await bounded(lookup), {});
  assert.deepEqual(await bounded(assetIndex('songs', source)), []);
  assert.notEqual(assetIndex('stations', source), lookup, 'a later lookup refreshes the metadata');
  await bounded(assetIndex('stations', source));
  const peer = [...wss.clients][0];
  const pong = bounded(once(peer, 'pong'));
  peer.ping(String(performance.now()));
  await pong;
  const perf = bounded(once(healthy, 'message'));
  healthy.send(JSON.stringify({ t: 'perf', room: { tickHz: 30 } }));
  const sample = JSON.parse(String((await perf)[0])).room;
  assert.equal(sample.tickHz, 30);
  assert.ok(sample.transport.heartbeatMs >= 0 && sample.transport.queuedBytes >= 0);
  const oversized = await connect();
  const oversizedClosed = bounded(once(oversized, 'close'));
  oversized.send('x'.repeat(70 * 1024));
  await oversizedClosed;
  assert.equal(healthy.readyState, WebSocket.OPEN);

  const invalid = await connect();
  const invalidClosed = bounded(once(invalid, 'close'));
  invalid.send(Buffer.from([0xc0, 0xaf]), { binary: false });
  await invalidClosed;

  const echoed = bounded(once(healthy, 'message'));
  healthy.send('still playing');
  assert.equal(String((await echoed)[0]), 'still playing');
  const health = await fetch(`http://127.0.0.1:${address.port}/health`, { signal: AbortSignal.timeout(5000) });
  assert.equal(await health.text(), 'ok');
  console.log('PASS oversized/compressed and invalid-UTF-8 clients disconnect; healthy socket and HTTP survive');
} finally {
  for (const ws of clients) ws.terminate();
  for (const ws of wss.clients) ws.terminate();
  await new Promise<void>((resolve) => wss.close(() => resolve()));
  await new Promise<void>((resolve, reject) => server.close((e) => e ? reject(e) : resolve()));
}
