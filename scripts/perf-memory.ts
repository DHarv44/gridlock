// Server memory per room (docs/PERF-BASELINE.md): heap and RSS after the imports, one city, one room,
// a second room, and two minutes of play. Each live room runs in a worker thread of its own
// (server/workerRoom.ts), so on the server every room also pays the imports.
// `node --expose-gc --import tsx scripts/perf-memory.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-perfmem-'));
process.env.GRIDLOCK_DATA = dir;
const gc = (globalThis as { gc?: () => void }).gc;
if (!gc) throw new Error('Run with node --expose-gc.');
const show = (what: string) => {
  gc(); gc();
  const m = process.memoryUsage();
  console.log(`${what.padEnd(34)} heap ${(m.heapUsed / 1048576).toFixed(0).padStart(4)} MiB, rss ${(m.rss / 1048576).toFixed(0).padStart(4)} MiB`);
};
try {
  show('start');
  const { generateCity } = await import('../src/shared/world/city');
  const { Room } = await import('../src/server/room');
  show('imports');
  const city = generateCity(1337);
  show('+ one city (generateCity)');
  const a = new Room('MEMA', 1337);
  a.stop();
  show('+ room 1');
  const b = new Room('MEMB', 4242);
  b.stop();
  show('+ room 2');
  const pl = a.join('mem', { send() {}, close() {} });
  if (typeof pl === 'string') throw new Error(pl);
  a.stop();
  for (let i = 0; i < 30 * 120; i++) a.tick();
  show('room 1 after 2 min with a player');
  void city; void b;
} finally {
  rmSync(dir, { recursive: true, force: true });
}
