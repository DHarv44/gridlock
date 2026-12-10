// No single bad input takes the server or a room down (docs/CODE-REVIEW.md 1a). A real server (on
// GRIDLOCK_PORT, default 5244, with a throwaway save folder) is sent each bad input: a WebSocket
// message of `null` and of other non-objects, `GET /%`, a radio station and a soundtrack song that
// won't decode or are called `constructor`, `constructor` at the console and as a cheat, and inputs
// that aren't a list. It must still answer, and the room still send snapshots. Then a room run here
// gets a system that throws every tick and a passer-by whose position isn't a number: the room
// keeps ticking, logs the failure once (not 30 times a second), and drops the broken passer-by.
// `npx tsx scripts/server-edges.ts`
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WebSocket } from 'ws';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-edges-'));
process.env.GRIDLOCK_DATA = dir;
const PORT = Number(process.env.GRIDLOCK_PORT ?? 5244);
let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---- The real server.
let log = '';
const server = spawn(process.execPath, ['--import', 'tsx', 'src/server/main.ts'], {
  env: { ...process.env, GRIDLOCK_PORT: String(PORT), GRIDLOCK_DATA: dir, GRIDLOCK_STORE: process.env.DATABASE_URL ? '' : 'memory' }, stdio: ['ignore', 'pipe', 'pipe'] });
server.stdout.on('data', (d) => { log += String(d); });
server.stderr.on('data', (d) => { log += String(d); });
let exited: number | null = null;
server.on('exit', (code) => { exited = code ?? -1; });
const done = (code: number) => { server.kill(); rmSync(dir, { recursive: true, force: true }); process.exit(code); };
for (let k = 0; k < 120 && !log.includes('GRIDLOCK server on'); k++) await sleep(250);
if (!log.includes('GRIDLOCK server on')) { console.log(log); console.log('FAIL the server did not start'); done(1); }

/** A raw GET (the path sent as is, not cleaned up by a URL parser); its status. */
const get = (path: string) => new Promise<number>((res) => {
  const req = request({ host: '127.0.0.1', port: PORT, path, method: 'GET' }, (r) => { r.resume(); res(r.statusCode ?? 0); });
  req.on('error', () => res(0));
  req.end();
});
check(await get('/%') === 400, 'GET /% answers 400');
check(await get('/radio/bayhaven/constructor/x.ogg') === 404, 'a radio station called constructor: 404');
check(await get('/radio/bayhaven/talk/%E0%A4%A') === 404, 'a radio file that won\'t decode: 404');
check(await get('/soundtrack/bayhaven/%') === 404, 'a soundtrack song that won\'t decode: 404');
check(await get('/api/health') === 200 && exited === null, 'the server still answers after those');
if (exited !== null) { console.log(log.slice(-2000)); console.log('the server went down; stopping here'); done(1); }

// ---- Over the socket.
const ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`);
const got: { t: string; [k: string]: unknown }[] = [];
ws.on('message', (d) => { try { got.push(JSON.parse(String(d))); } catch { /* not ours */ } });
await new Promise<void>((res, rej) => { ws.once('open', () => res()); ws.once('error', rej); });
for (const bad of ['null', '5', '"hello"', 'true', '[]', '{}', '{"t":5}']) ws.send(bad);
await sleep(300);
check(exited === null && ws.readyState === ws.OPEN, 'null, numbers, strings, lists and t-less objects: the server and the socket carry on');
const { PROTOCOL_VERSION } = await import('../src/shared/protocol');
const { netHi } = await import('./players');
const edge = await netHi(`http://127.0.0.1:${PORT}`, `Edge${Date.now().toString(36)}`);
ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL_VERSION, universe: 'bayhaven', room: '', create: true, key: edge.key, charId: edge.charId }));
for (let k = 0; k < 240 && !got.some((m) => m.t === 'welcome'); k++) await sleep(250);
check(got.some((m) => m.t === 'welcome'), 'and a hello after them still gets in');
for (const i of [5, 'x', null, { length: 3 }, Array.from({ length: 1500 }, () => [0, 0, 0, 0, 0, 0, 0, -1])]) ws.send(JSON.stringify({ t: 'in', i }));
const said = (line: string) => new Promise<string[]>((res) => {
  const from = got.length;
  ws.send(JSON.stringify({ t: 'console', line }));
  const wait = async () => {
    for (let k = 0; k < 40; k++) { const m = got.slice(from).find((x) => x.t === 'console'); if (m) return res(m.lines as string[]); await sleep(50); }
    res([]);
  };
  void wait();
});
const lines = [...await said('constructor'), ...await said('help constructor'), ...await said('cheat constructor'), ...await said('cheat __proto__')];
check(lines.some((l) => l.startsWith('Unknown command')) && lines.filter((l) => l.startsWith('Unknown cheat')).length === 2,
  `constructor at the console and as a cheat is unknown (${lines.length} lines back)`);
const before = got.filter((m) => m.t === 's').length;
await sleep(1500);
const snaps = got.filter((m) => m.t === 's').length - before;
check(exited === null && ws.readyState === ws.OPEN && snaps > 10, `the room still runs after inputs that aren't a list (${snaps} snapshots in 1.5 s)`);
check(!/failed:|uncaught/i.test(log), 'and nothing was logged as failed on the way');
ws.close();
server.kill();
await sleep(300);

// ---- A room here, with a system that throws every tick.
const { Room } = await import('../src/server/room');
const { RULES, PEDS } = await import('../src/shared/packs');
const { spawnPed } = await import('../src/server/game/factory');
const room = new Room('EDGE', RULES.citySeed);
room.stop();
const sent: string[] = [];
const pl = room.join('Edgy', { send: (m) => { sent.push(m); }, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const errors: string[] = [];
const error = console.error, warn = console.warn;
console.error = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
console.warn = (...a: unknown[]) => { errors.push(a.map(String).join(' ')); };
(room as unknown as { dispatch: { update: () => void } }).dispatch.update = () => { throw new Error('a system that always throws'); };
const me = w.peds.get(pl.pid)!;
const broken = spawnPed(w, PEDS.findIndex((p) => p.behaviour === 'civilian'), me.body.x + 30, me.body.y);
broken.body.x = NaN;
const t0 = w.time;
sent.length = 0;
for (let k = 0; k < 90; k++) { pl.queue.push([0, 0, 0, 0, 0, me.aim, 0, -1]); room.tick(); }
console.error = error; console.warn = warn;
const logged = errors.filter((e) => e.includes('Dispatch failed')).length;
check(Math.abs(w.time - t0 - 3) < 0.01 && sent.some((s) => s.startsWith('{"t":"s"')), `a system that throws every tick: the room ticks on and sends snapshots (${(w.time - t0).toFixed(2)} s)`);
check(logged === 1, `...and it's logged once, not every tick (${logged} times in 90 ticks)`);
check(!w.peds.has(broken.id) && w.peds.has(pl.pid), 'a passer-by whose position isn\'t a number is dropped; the player stays');
const { runConsole } = await import('../src/server/game/systems/console');
check(runConsole({ w, pl, host: true }, 'constructor')[0]?.startsWith('Unknown command') ?? false, 'the console here: constructor is no command');

console.log(failures ? `${failures} check(s) failed` : 'all edge checks passed');
done(failures ? 1 : 0);
