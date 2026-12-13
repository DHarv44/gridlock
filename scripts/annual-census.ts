// Same starting census and clock. Compare a complete year, bounded steps, and
// a shutdown partway through a year, including reload of the persisted result.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-annual-'));
process.env.GRIDLOCK_DATA = dir;
try {
  const { Room } = await import('../src/server/room');
  const { RULES } = await import('../src/shared/packs');
  const { loadRoom, saveRoom } = await import('./saveStore');
  const base = new Room('BASE', RULES.citySeed);
  base.stop();
  await base.persist();
  const save = loadRoom('BASE')!;
  const run = async (code: string, mode: 'sync' | 'steps' | 'close') => {
    saveRoom(code, save);
    const room = new Room(code, RULES.citySeed, undefined, undefined, undefined, true);
    room.stop();
    const { life, world } = room;
    assert(life);
    world.gameDay += RULES.yearDays;
    life.update(mode === 'sync' ? Infinity : 0);
    if (mode !== 'sync') assert(life.aging);
    if (mode === 'steps') {
      let steps = 0;
      while (life.aging && ++steps < 500) life.update(0);
      assert(steps > 2 && !life.aging);
    }
    await room.persist();
    assert(!life.aging);
    const stored = loadRoom(code)!.census!;
    assert.equal(stored.year, (save.census!.year ?? 0) + 1);
    return stored.residents.map(r => [r.id, r.age, r.role, r.household, r.identity, r.job, r.profession, r.deceased, r.history]);
  };
  const expected = await run('SYNC', 'sync');
  assert.deepEqual(await run('STEP', 'steps'), expected);
  assert.deepEqual(await run('STOP', 'close'), expected);
  console.log('Equal annual census after uninterrupted, sliced and shutdown saves:', expected.length);
} finally { rmSync(dir, { recursive: true, force: true }); }
