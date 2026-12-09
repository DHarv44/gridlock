// Actual worker startup/shutdown and saves (gzipped in the room's thread, kept by the store): not only
// the in-process lobby fixture.
import assert from 'node:assert/strict';
import { Lobby } from '../src/server/lobby';
import { WorkerRoom } from '../src/server/workerRoom';
import { loadAllUniverses } from '../src/universes';
import { RULES, UNIVERSE } from '../src/shared/packs';
import { SAVE_VERSION } from '../src/server/persist';
import { MemoryStore } from '../src/server/db/memoryStore';
import { saveText } from '../src/server/db/saveBody';
import { CalendarSocket, fixture, hello, limits } from './calendar-fixtures';

const universes = await loadAllUniverses();
async function openRoom(store: MemoryStore) {
  const lobby = new Lobby({ universes, limits, store }), s = new CalendarSocket();
  try {
    const ready = s.joined(); lobby.attach(s as never); s.say(hello('DATE', {}, store));
    return await ready;
  } finally { s.close(); await lobby.closeAll(); }
}
for (const kind of ['normal', 'version', 'seed', 'backup'] as const) {
  const store = new MemoryStore();
  const save = fixture(kind === 'seed' ? 14 : 0);
  if (kind === 'backup') store.putSync('DATE', UNIVERSE.id, JSON.stringify(save), SAVE_VERSION);
  store.putSync('DATE', UNIVERSE.id, JSON.stringify({ ...save,
    ...(kind === 'version' || kind === 'backup' ? { version: 19 /* last incompatible city layout */ } : {}),
    ...(kind === 'seed' ? { seed: RULES.citySeed + 1 } : {}),
  }));
  const first = await openRoom(store), expected = save.gameDay! + save.calendarShift!;
  assert.equal(first.cd, expected); assert.equal(first.dpm, save.settings!.daysPerMonth);
  const kept = store.savesSync('DATE');
  assert.equal(kept.length, 2, 'the current save and the one before it');
  for (const s of kept) {
    if (s.slot === 'previous' && kind !== 'normal') continue; // (the old world, or the old backup, as it was)
    assert.ok('parts' in s.body && !!s.body.parts.world && !!s.body.parts.npcs && !!s.body.parts.vehicles, 'a worker room hands over its save in parts, gzipped: the world, its NPCs and its vehicles');
    const disk = JSON.parse(saveText(s.body));
    assert.equal(disk.gameDay + disk.calendarShift, expected); assert.equal(disk.settings.daysPerMonth, first.dpm);
    assert.ok(disk.gameMinutes >= 875 && disk.gameMinutes < 876, 'clock not reset to morning');
  }
  const second = await openRoom(store); assert.equal(second.cd, expected); assert.equal(second.dpm, first.dpm);
  console.log(`PASS ${kind}: two real worker lifecycles retain calendar in welcomes, saves and the previous save`);
}
{
  const store = new MemoryStore();
  const lobby = new Lobby({ universes, limits, store }), host = new CalendarSocket();
  try {
    const ready = host.joined(); lobby.attach(host as never);
    host.say(hello('BORN', { resume: false, create: true, month: 5, char: {
      id: 'calendar-owner', name: 'Calendar owner', universe: UNIVERSE.id, look: {},
      created: 1, lastPlayed: 1, cash: 0, bank: 0, garage: [], felonies: {}, deaths: 0, respect: {},
    } }, store));
    assert.equal((await ready).room, 'BORN');
    assert.equal(store.worldSync('BORN')?.host, 'calendar-owner', 'the lobby records the host as the world is made');
    console.log('PASS a genuinely new character-hosted world starts with its host recorded');
  } finally { host.close(); await lobby.closeAll(); }
}
// Bypass the lobby to model a save disappearing between its lookup and the worker's startup.
const store = new MemoryStore();
const worker = new WorkerRoom({ code: 'LOST', universe: UNIVERSE.id, requireSave: true, saves: [], startOvers: {} }, store);
try {
  const timeout = new Promise<never>((_, reject) => { const t = setTimeout(() => reject(new Error('Worker refusal timed out')), 60000); t.unref(); });
  const result = await Promise.race([worker.join('Missing save', { send() {}, close() {} }, undefined), timeout]);
  assert.ok('error' in result && result.error.includes('No readable save'));
  assert.equal(store.savesSync('LOST').length, 0);
  console.log('PASS worker rechecks required save and refuses without creating a replacement');
} finally { await worker.close().catch(() => {}); }
