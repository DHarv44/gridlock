// node --import tsx scripts/bench-save-age.mjs [days]
// Accelerate the calendar across hourly boundaries. This measures capture cost
// as records age, not real-time gameplay, encoding, compression or DB latency.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setImmediate as yieldTurn } from 'node:timers/promises';

const days = Number(process.argv[2] ?? 10);
if (!Number.isInteger(days) || days < 0 || days > 365) throw new Error('Expected 0–365 days');
const dir = mkdtempSync(join(tmpdir(), 'gridlock-age-'));
process.env.GRIDLOCK_DATA = dir;
process.env.GRIDLOCK_DEV = '1';
process.env.GRIDLOCK_STORE = 'memory';
delete process.env.DATABASE_URL;
const { Rng } = await import('../src/shared/rng.ts');
const rng = new Rng(1337);
Math.random = () => rng.next();
const { Room } = await import('../src/server/room.ts');
const room = new Room('AUDT', 1337);
try {
  for (const spot of ['Ironworks', 'Crown Center']) {
    const player = room.join('Audit' + room.world.players.size, { send() {}, close() {} });
    if (typeof player === 'string') throw new Error(player);
    for (const line of ['cheat tp ' + spot, 'cheat god']) room.onMessage(player, { t: 'console', line });
  }
  room.stop();
  for (let day = 0; day <= days; day++) {
    for (let i = 0; i < (day ? 720 : 150); i++) {
      if (day && i % 30 === 0) room.world.gameMinutes = (Math.floor(room.world.gameMinutes / 60) + 1) * 60 - 0.5;
      room.saveT = 0;
      room.tick();
      await yieldTurn();
    }
    const samples = [];
    for (let i = 0; i < 22; i++) {
      const begin = performance.now();
      const save = room.capture();
      const job = room.saver.capture(save, room.extras(save));
      const elapsed = performance.now() - begin;
      job.frame?.close();
      if (i >= 2) samples.push(elapsed);
      await yieldTurn();
    }
    samples.sort((a, b) => a - b);
    console.log(JSON.stringify({ day, residents: room.census.residents.length, households: room.census.households.length,
      medianMs: +samples[10].toFixed(2), maxMs: +samples.at(-1).toFixed(2) }));
  }
} finally {
  room.stop();
  rmSync(dir, { recursive: true, force: true });
}
