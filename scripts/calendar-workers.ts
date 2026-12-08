// Actual worker startup/shutdown and disk saves: not only the in-process lobby fixture.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Lobby } from '../src/server/lobby';
import { WorkerRoom } from '../src/server/workerRoom';
import { loadAllUniverses } from '../src/universes';
import { RULES, UNIVERSE } from '../src/shared/packs';
import { roomFile, SAVE_VERSION } from '../src/server/persist';
import { CalendarSocket, fixture, hello, limits } from './calendar-fixtures';

const previous = process.env.GRIDLOCK_DATA, root = mkdtempSync(join(tmpdir(), 'gridlock-calendar-worker-'));
const universes = await loadAllUniverses();
async function openRoom() {
  const lobby = new Lobby({ universes, limits }), s = new CalendarSocket();
  try {
    const ready = s.joined(); lobby.attach(s as never); s.say(hello('DATE'));
    return await ready;
  } finally { s.close(); await lobby.closeAll(); }
}
try {
  for (const kind of ['normal', 'version', 'seed', 'backup'] as const) {
    process.env.GRIDLOCK_DATA = join(root, kind); mkdirSync(process.env.GRIDLOCK_DATA);
    const save = fixture(kind === 'seed' ? 14 : 0), file = roomFile('DATE');
    writeFileSync(file, JSON.stringify({ ...save,
      ...(kind === 'version' || kind === 'backup' ? { version: SAVE_VERSION - 1 } : {}),
      ...(kind === 'seed' ? { seed: RULES.citySeed + 1 } : {}),
    }));
    if (kind === 'backup') writeFileSync(file + '.bak', JSON.stringify(save));
    const first = await openRoom(), expected = save.gameDay! + save.calendarShift!;
    assert.equal(first.cd, expected); assert.equal(first.dpm, save.settings!.daysPerMonth);
    for (const path of [file, file + '.bak']) {
      const disk = JSON.parse(readFileSync(path, 'utf8'));
      assert.equal(disk.gameDay + disk.calendarShift, expected); assert.equal(disk.settings.daysPerMonth, first.dpm);
      assert.ok(disk.gameMinutes >= 875 && disk.gameMinutes < 876, 'clock not reset to morning');
    }
    const second = await openRoom(); assert.equal(second.cd, expected); assert.equal(second.dpm, first.dpm);
    console.log(`PASS ${kind}: two real worker lifecycles retain calendar in welcomes, saves and rotating backup`);
  }
  process.env.GRIDLOCK_DATA = join(root, 'new-character'); mkdirSync(process.env.GRIDLOCK_DATA);
  const lobby = new Lobby({ universes, limits }), host = new CalendarSocket();
  try {
    const ready = host.joined(); lobby.attach(host as never);
    host.say(hello('BORN', { resume: false, create: true, month: 5, char: {
      id: 'calendar-owner', name: 'Calendar owner', universe: UNIVERSE.id, look: {},
      created: 1, lastPlayed: 1, cash: 0, bank: 0, garage: [], felonies: {}, deaths: 0, respect: {},
    } }));
    assert.ok(existsSync(join(process.env.GRIDLOCK_DATA!, 'game-BORN.json')), 'lobby reserves the host before worker startup');
    assert.equal((await ready).room, 'BORN');
    console.log('PASS a genuinely new character-hosted world starts after its host record is reserved');
  } finally { host.close(); await lobby.closeAll(); }
  // Bypass the lobby's first lookup to model a save disappearing between lookup and worker startup.
  process.env.GRIDLOCK_DATA = join(root, 'race'); mkdirSync(process.env.GRIDLOCK_DATA);
  const worker = new WorkerRoom({ code: 'LOST', universe: UNIVERSE.id, requireSave: true });
  try {
    const timeout = new Promise<never>((_, reject) => { const t = setTimeout(() => reject(new Error('Worker refusal timed out')), 60000); t.unref(); });
    const result = await Promise.race([worker.join('Missing save', { send() {}, close() {} }, undefined), timeout]);
    assert.ok('error' in result && result.error.includes('No readable save'));
    assert.equal(existsSync(roomFile('LOST')), false);
    console.log('PASS worker rechecks required save and refuses without creating a replacement');
  } finally { await worker.close().catch(() => {}); }
} finally {
  rmSync(root, { recursive: true, force: true });
  if (previous === undefined) delete process.env.GRIDLOCK_DATA; else process.env.GRIDLOCK_DATA = previous;
}
