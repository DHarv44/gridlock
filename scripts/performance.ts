// Accelerated idle-room soak. Exercise normal ticks, snapshots and autosaves with a single observer.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TICK_HZ } from '../src/shared/protocol';

const minutes = Number(process.argv[2] ?? 10);
if (!Number.isSafeInteger(minutes) || minutes < 1) throw new Error('Supply a positive whole number of minutes.');
const dir = mkdtempSync(join(tmpdir(), 'gridlock-perf-'));
process.env.GRIDLOCK_DATA = dir;
try {
  const { Room } = await import('../src/server/room');
  const room = new Room('PERF', 1337);
  const observer = room.join('Observer', { send() {}, close() {} });
  room.stop();
  if (typeof observer === 'string') throw new Error(observer);
  console.log('minute,mean_ms,p95_ms,worst_ms,ticks_over_budget,heap_MiB,peds,vehicles');
  for (let minute = 1; minute <= minutes; minute++) {
    const samples: number[] = [];
    for (let i = 0; i < TICK_HZ * 60; i++) {
      const start = performance.now();
      room.tick();
      samples.push(performance.now() - start);
    }
    samples.sort((a, b) => a - b);
    global.gc?.();
    const mean = samples.reduce((sum, v) => sum + v, 0) / samples.length;
    console.log([minute, mean.toFixed(2), samples[Math.ceil(samples.length * .95) - 1].toFixed(2),
      samples[samples.length - 1].toFixed(1), samples.filter(v => v > 1000 / TICK_HZ).length,
      Math.round(process.memoryUsage().heapUsed / 1048576), room.world.peds.size, room.world.vehicles.size].join(','));
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
