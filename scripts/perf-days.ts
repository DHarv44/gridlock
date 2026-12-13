// The once-a-game-hour and once-a-day work, for docs/PERF-BASELINE.md. A measurement tool, not a
// test: node --expose-gc --import tsx scripts/perf-days.ts [days=16]
// One player stands downtown. Each game hour is jumped to just short of the next one and 30 ticks run
// across it, so a day takes 720 ticks instead of 43,200. Reports the worst tick of each kind of hour,
// the systems behind it, and how the census, the heap and the save file grow with the days.
// Add --settle to let pending writes and background catalog messages settle
// between hourly windows and sample retained heap every fourth day.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const DAYS = Number(process.argv[2] ?? 16);
const settle = process.argv.includes('--settle');
const turn = () => new Promise<void>(resolve => setImmediate(resolve));
let peakLife = 0;
const dir = mkdtempSync(join(tmpdir(), 'gridlock-days-'));
process.env.GRIDLOCK_DATA = dir;
const { slotText } = await import('./saveStore');
const { Rng } = await import('../src/shared/rng');
const rng = new Rng(1337);
Math.random = () => rng.next();
const { Room } = await import('../src/server/room');

const room = new Room('DAYS', 1337);
room.stop();
const player = room.join('Days', { close() {}, send() {} });
if (typeof player === 'string') throw new Error(player);
player.god = true;
room.stop();
const w = room.world;

const SYSTEMS = ['econ', 'items', 'housing', 'rentals', 'firms', 'estimates', 'deals', 'life', 'feelings', 'missions', 'story', 'business', 'owned', 'zoos', 'squareMarkets', 'pop'];
let tickMs = new Map<string, number>();
for (const name of [...SYSTEMS, 'persist']) {
  const rec = room as unknown as Record<string, any>;
  const obj = name === 'persist' ? rec : rec[name];
  const key = name === 'persist' ? 'persist' : 'update';
  if (!obj?.[key]) continue;
  const inner = obj[key].bind(obj);
  obj[key] = (...a: unknown[]) => {
    const s = performance.now(), out = inner(...a);
    const elapsed = performance.now() - s;
    tickMs.set(name, (tickMs.get(name) ?? 0) + elapsed);
    if (name === 'life') peakLife = Math.max(peakLife, elapsed);
    return out;
  };
}

for (let i = 0; i < 900; i++) room.tick();

interface Worst { ms: number; systems: string }
const worst = (): Worst => ({ ms: 0, systems: '' });
const run = (ticks: number, into: Worst) => {
  for (let i = 0; i < ticks; i++) {
    tickMs = new Map();
    const s = performance.now();
    room.tick();
    const ms = performance.now() - s;
    if (ms > into.ms) {
      into.ms = ms;
      into.systems = [...tickMs].sort((a, b) => b[1] - a[1]).slice(0, 4).filter(([, v]) => v > 1).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(' + ');
    }
  }
};
const size = async () => {
  const c = (room as unknown as { census: { residents: { deceased?: boolean }[]; households: unknown[] } }).census;
  const write = room.persist();
  if (settle) { await write; await turn(); }
  global.gc?.();
  return `residents ${c.residents.length} (living ${c.residents.filter((r) => !r.deceased).length}),households ${c.households.length},save ${(Buffer.byteLength(slotText('DAYS', 'current') ?? '') / 1024).toFixed(0)} KiB,heap ${(process.memoryUsage().heapUsed / 1048576).toFixed(0)} MiB`;
};

console.log(`start,day ${w.gameDay},${await size()}`);
console.log('day,worst_plain_hour_ms,systems,median_hour_ms,worst_midnight_ms,systems');
for (let d = 0; d < DAYS; d++) {
  const plain = worst(), midnight = worst(), hours: number[] = [];
  const from = Math.floor(w.gameMinutes / 60) % 24;
  for (let h = from; h < 24; h++) {
    const one = worst();
    w.gameMinutes = (h + 1) * 60 - 0.5; // the hour turns a few ticks into the run
    run(30, h === 23 ? midnight : one);
    if (settle) await turn();
    if (h === 23) break;
    hours.push(one.ms);
    if (one.ms > plain.ms) Object.assign(plain, one);
  }
  hours.sort((a, b) => a - b);
  console.log(`${w.gameDay},${plain.ms.toFixed(0)},${plain.systems},${(hours[hours.length >> 1] ?? 0).toFixed(0)},${midnight.ms.toFixed(0)},${midnight.systems}`);
  if (settle && d + 1 < DAYS && (d + 1) % 4 === 0) console.log(`sample,day ${w.gameDay},${await size()}`);
}
console.log(`peak life update ${peakLife.toFixed(1)} ms`);
console.log(`end,day ${w.gameDay},${await size()}`);
rmSync(dir, { recursive: true, force: true });
process.exit(0);
