// Headless multiplayer monitor: watches a running room from a terminal, no browser and no player.
// It connects as a watcher (server/watchers.ts; needs the server's MONITOR_KEY) and prints a line
// a second: the room's tick time and slowest part, how its snapshots are reaching us (rate, the
// longest gap, how many came bunched together, jitter, size), our ping, and any player whose own
// connection report looks bad (pulled back by the server, inputs going quiet, ping or snapshot
// gaps); everyone's full line every 30 s. Everything goes to a JSON-lines log too, and Ctrl+C
// prints a summary of the session.
//
//   $env:MONITOR_KEY = '…'; npm run monitor -- https://your-server.up.railway.app HLQQ
//   (or --key=…; --quiet prints only the problems and the summary)
import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import WebSocket from 'ws';
import { type PlayerNet, PROTOCOL_VERSION, type RoomPerformance, type S2C, SNAP_EVERY, TICK_HZ } from '../src/shared/protocol';

const args = process.argv.slice(2);
const flag = (name: string) => args.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const [base, roomArg] = args.filter((a) => !a.startsWith('--'));
const key = flag('key') ?? process.env.MONITOR_KEY;
const quiet = args.includes('--quiet');
// The room: its own argument, or the code after # in the game's link.
const room = (roomArg ?? base?.split('#')[1] ?? '').toUpperCase();
if (!base || !room || !key) {
  console.log('Usage: npm run monitor -- <game link with #ROOM, or server url and ROOM> [--key=…] [--quiet]   (or set MONITOR_KEY)');
  process.exit(1);
}
const wsUrl = base.replace(/^http/, 'ws').replace(/\/?(#.*)?$/, '') + '/ws';

/** A player's report is worth flagging past any of these. */
const BAD = { snap: 1, stale: 0, rtt: 300, stall: 300, gap: 400 };
const badWhy = (n: PlayerNet): string[] => [
  n.snap > BAD.snap && `pulled ${n.snap.toFixed(1)} m${n.snaps > 1 ? ` (${n.snaps}×)` : ''}`,
  n.stale > BAD.stale && `ran ${n.stale} ticks on a stale input`,
  n.stall > BAD.stall && `inputs went quiet ${n.stall} ms`,
  n.rtt > BAD.rtt && `ping ${n.rtt} ms`,
  n.gap > BAD.gap && `waited ${n.gap} ms for a snapshot`,
].filter((s): s is string => !!s);

const stamp = () => new Date().toTimeString().slice(0, 8);
mkdirSync('logs/monitor', { recursive: true });
const logFile = join('logs/monitor', `${room}-${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.jsonl`);
const log = (rec: object) => appendFileSync(logFile, JSON.stringify({ at: Date.now(), ...rec }) + '\n');

// Snapshot beats over the current second: arrival gaps, bunching (two within 15 ms), lateness
// against the room's clock (jitter: how much later than the earliest the beats arrive), bytes.
const NOMINAL = 1000 * SNAP_EVERY / TICK_HZ;
let beats = 0, maxGap = 0, bunched = 0, bytes = 0, minLate = Infinity, maxLate = -Infinity;
let offset = NaN; // arrival clock − room clock, at its smallest seen
let rtt = 0;

/** The beats' spacing at one stage of their way (the room's thread, the server's main thread, here):
 *  the longest gap and how many came within 15 ms of the one before. Where bunching first shows is
 *  where the packets are held up. */
class Stage {
  private last = 0;
  gap = 0;
  bunched = 0;
  add(t: number | undefined): void {
    if (t === undefined) return;
    if (this.last) { const g = t - this.last; this.gap = Math.max(this.gap, g); if (g < 15) this.bunched++; }
    this.last = t;
  }
  reset(): void { this.gap = 0; this.bunched = 0; }
  toString(): string { return `${this.bunched}/${Math.round(this.gap)}`; }
}
const stages = { room: new Stage(), main: new Stage(), here: new Stage() };
let maxBuf = 0, mainLag = 0, stamped = false;

// The session, for the summary.
const session = { seconds: 0, worstTick: 0, worstPhase: '', ticksOver: 0, maxGap: 0, maxJitter: 0, worstRtt: 0, players: new Map<string, { reports: number; bad: number; snap: number; stale: number; stall: number; rtt: number; last: string }>() };

function onBeat(m: Extract<S2C, { t: 'beat' }>): void {
  const now = performance.now();
  stages.room.add(m.wt); stages.main.add(m.mt); stages.here.add(now);
  if (m.mt !== undefined) stamped = true;
  maxBuf = Math.max(maxBuf, m.buf ?? 0);
  mainLag = Math.max(mainLag, m.lag ?? 0);
  maxGap = stages.here.gap; bunched = stages.here.bunched;
  beats++;
  bytes += m.bytes;
  const st = m.st;
  const o = now - st;
  if (!(o >= offset)) offset = o; // also takes the first
  const late = o - offset;
  minLate = Math.min(minLate, late);
  maxLate = Math.max(maxLate, late);
}

function onPerf(p: RoomPerformance): void {
  session.seconds++;
  const jitter = Number.isFinite(maxLate) ? Math.round(maxLate - minLate) : 0;
  if (p.worstMs > session.worstTick) { session.worstTick = p.worstMs; session.worstPhase = p.worstPhase?.name ?? ''; }
  if (p.worstMs > 1000 / TICK_HZ) session.ticksOver++;
  session.maxGap = Math.max(session.maxGap, maxGap);
  session.maxJitter = Math.max(session.maxJitter, jitter);
  session.worstRtt = Math.max(session.worstRtt, rtt);
  const over = p.worstMs > 1000 / TICK_HZ;
  const line = `${stamp()}  tick ${p.meanMs.toFixed(1)} ms, worst ${p.worstMs}${p.worstPhase ? ` (${p.worstPhase.name})` : ''}${over ? ' OVER' : ''}`
    + ` · ${p.tickHz}/${TICK_HZ} Hz · snaps ${beats}/s, longest gap ${Math.round(maxGap)} ms, ${bunched} bunched, jitter ${jitter} ms`
    + (stamped ? ` [bunched/longest gap: room ${stages.room} · main ${stages.main} · here ${stages.here}; main thread stall ${mainLag} ms, queued ${maxBuf} B]` : '')
    + ` · ${Math.round(bytes / 1024)} KB/s to ${p.net?.length ?? 0} players · ping ${Math.round(rtt)} ms · ${p.peds} people ${p.vehicles} vehicles`;
  // Reports come every 2 s and each sample repeats the latest: a report is new once.
  const fresh = (p.net ?? []).filter((n) => session.players.get(n.name)?.last !== JSON.stringify(n));
  const flagged = fresh.map((n) => ({ n, why: badWhy(n) })).filter((f) => f.why.length);
  const full = session.seconds % 30 === 0;
  if (!quiet || over || maxGap > 2.5 * NOMINAL) console.log(line);
  for (const { n, why } of flagged) console.log(`          ⚠ ${n.name}: ${why.join(', ')}`);
  if (full && !quiet) for (const n of p.net ?? []) console.log(`            ${n.name.padEnd(16)} ping ${n.rtt} · behind ${n.delay} ms · pulled ${n.snap} m (${n.snaps}×) · input gap ${n.stall} ms · snapshot gap ${n.gap} ms · held ${n.held} · stale ${n.stale}`);
  for (const n of fresh) {
    const s = session.players.get(n.name) ?? { reports: 0, bad: 0, snap: 0, stale: 0, stall: 0, rtt: 0, last: '' };
    s.last = JSON.stringify(n);
    s.reports++; if (badWhy(n).length) s.bad++;
    s.snap = Math.max(s.snap, n.snap); s.stale += n.stale; s.stall = Math.max(s.stall, n.stall); s.rtt = Math.max(s.rtt, n.rtt);
    session.players.set(n.name, s);
  }
  log({ perf: p, snaps: { beats, maxGap: Math.round(maxGap), bunched, jitter, bytes,
    stages: Object.fromEntries(Object.entries(stages).map(([k, s]) => [k, { bunched: s.bunched, gap: Math.round(s.gap) }])), mainLag, maxBuf }, rtt: Math.round(rtt) });
  beats = bunched = bytes = 0; maxGap = 0; minLate = Infinity; maxLate = -Infinity;
  for (const s of Object.values(stages)) s.reset();
  maxBuf = mainLag = 0;
}

function summary(): void {
  const s = session;
  console.log(`\n${room}: watched ${s.seconds} s · worst tick ${s.worstTick} ms${s.worstPhase ? ` (${s.worstPhase})` : ''}, ${s.ticksOver} seconds with a tick over budget`
    + ` · longest snapshot gap ${Math.round(s.maxGap)} ms · worst jitter ${s.maxJitter} ms · worst ping ${Math.round(s.worstRtt)} ms`);
  for (const [name, p] of s.players) {
    console.log(`  ${name.padEnd(16)} bad ${Math.round(100 * p.bad / Math.max(1, p.reports))}% of the time · worst pull ${p.snap} m · ${p.stale} stale ticks · longest input gap ${p.stall} ms · worst ping ${p.rtt} ms`);
  }
  console.log(`Log: ${logFile}`);
}

const ws = new WebSocket(wsUrl, { perMessageDeflate: true });
let pinger: ReturnType<typeof setInterval> | undefined;
ws.on('open', () => {
  ws.send(JSON.stringify({ t: 'hello', v: PROTOCOL_VERSION, universe: '', name: 'monitor', room, create: false, watch: key }));
  pinger = setInterval(() => ws.send(JSON.stringify({ t: 'ping', ts: performance.now() })), 2000);
});
let silentSince = Date.now();
ws.on('message', (raw) => {
  const m = JSON.parse(String(raw)) as S2C;
  silentSince = Date.now();
  switch (m.t) {
    case 'watching': console.log(`Watching ${m.room} (${m.universe}) · ${m.players.length ? m.players.join(', ') : 'nobody in it'} · log ${logFile}`); break;
    case 'reject': console.log(`Refused: ${m.reason}`); process.exit(1); break;
    case 'beat': onBeat(m); break;
    case 'pong': { const r = performance.now() - m.ts; rtt = rtt ? rtt * 0.7 + r * 0.3 : r; break; }
    case 'perf': onPerf(m.room); break;
    case 'players': log({ players: m.list.map((p) => ({ name: p.name, ping: p.ping, x: p.x, y: p.y, vid: p.vid })) }); break;
  }
});
// The room sleeps while nobody's in it (and says nothing): say so now and then.
setInterval(() => { if (Date.now() - silentSince > 10_000) { console.log(`${stamp()}  (room quiet: nobody playing?)`); silentSince = Date.now(); } }, 1000).unref();
ws.on('close', () => { clearInterval(pinger); console.log('Connection closed.'); summary(); process.exit(0); });
ws.on('error', (err) => { console.log(`Connection error: ${err.message}`); process.exit(1); });
process.on('SIGINT', () => { summary(); process.exit(0); });
