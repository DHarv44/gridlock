// Headless check of deterministic runs (server game/determinism.ts): a room in the town as it is,
// traffic and passers-by, plays out the same every run however busy the machine. Runs itself twice in
// child processes, the second time beside busy loops on every core, and compares a fingerprint of
// every ped and vehicle every few seconds. (`--once`: one run, printing its fingerprints.)
// `npx tsx scripts/determinism.ts [seconds]`
import { spawnSync } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';

const secs = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 30);

if (process.argv.includes('--once')) {
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = mkdtempSync(join(tmpdir(), 'gridlock-determinism-'));
  process.env.GRIDLOCK_DATA = dir;
  process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
  const { Room } = await import('../src/server/room');
  const { RULES } = await import('../src/shared/packs');
  const { deterministic } = await import('../src/server/game/determinism');
  deterministic();
  const room = new Room('DETER', RULES.citySeed);
  room.stop();
  const joined = room.join('Watcher', { send: () => {}, close: () => {} });
  if (typeof joined === 'string') throw new Error(joined);
  const w = room.world;
  /** Every ped's and vehicle's id and position (to the millimeter), folded into one number. */
  const fingerprint = () => {
    let h = 2166136261;
    const add = (n: number) => { h = Math.imul(h ^ (n | 0), 16777619); };
    for (const p of w.peds.values()) { add(p.id); add(p.body.x * 1000); add(p.body.y * 1000); }
    for (const v of w.vehicles.values()) { add(v.id); add(v.body.x * 1000); add(v.body.y * 1000); }
    return `${(h >>> 0).toString(16)} ${w.peds.size}p ${w.vehicles.size}v`;
  };
  for (let s = 0; s < secs; s++) {
    for (let k = 0; k < 30; k++) { joined.queue.push([0, 0, 0, 0, 0, 0, 0, -1]); room.tick(); }
    if ((s + 1) % 5 === 0) console.log(`${s + 1} s ${fingerprint()}`);
  }
  process.exit(0);
}

const run = () => {
  const r = spawnSync(process.execPath, [...process.execArgv, process.argv[1], '--once', String(secs)], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr || `exit ${r.status}`);
  return r.stdout.trim().split('\n');
};
let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const quiet = run();
const spin = 'const end = Date.now() + 1e9; while (Date.now() < end) {}';
const busy = Array.from({ length: availableParallelism() }, () => new Worker(spin, { eval: true }));
const loaded = run();
await Promise.all(busy.map((b) => b.terminate()));

const split = quiet.findIndex((l, i) => l !== loaded[i]);
check(quiet.length === Math.floor(secs / 5) &&quiet.at(-1)!.includes('p ') && !/ 0p /.test(quiet.at(-1)!),
  `a populated town for ${secs} s (${quiet.at(-1)})`);
check(split < 0 && quiet.length === loaded.length,
  split < 0 ? 'the same every run, with every core busy or not' : `they part at ${quiet[split]} vs ${loaded[split]}`);
console.log(failures ? `${failures} check(s) failed` : 'all determinism checks passed');
process.exit(failures ? 1 : 0);
