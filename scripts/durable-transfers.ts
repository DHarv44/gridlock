// Faults at both ends of a deleted-game transfer. The child exits without Room.leave or another
// autosave, as a stopped server would. Only the room files and the last browser save survive.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ITEMS, RULES, UNIVERSE, VEHICLES, type CharacterProgress } from '../src/shared/packs';
import { loadCharacters, saveProgress } from '../src/client/lobby/characterStore';
import { Lobby } from '../src/server/lobby';
import { LocalRoom } from '../src/server/roomHost';
import { sanitizeCharacter } from '../src/server/characters';
import { deleteSaved, gameGone } from '../src/server/deleteGame';
import { transfersFor } from '../src/server/handovers';
import { characterPath, loadRoom, roomFile, saveRoom, SAVE_VERSION, writeCharacterFile, writeGameRecord, type RoomSave } from '../src/server/persist';
import { Room } from '../src/server/room';
import { WorkerRoom } from '../src/server/workerRoom';

const [mode, scratch] = process.argv.slice(2);
const dir = scratch ?? mkdtempSync(join(tmpdir(), 'gridlock-durable-'));
process.env.GRIDLOCK_DATA = dir;
const walletFile = join(dir, 'last-browser-save.json');
const base: RoomSave = { version: SAVE_VERSION, universe: UNIVERSE.id, seed: RULES.citySeed, gameMinutes: 720, profiles: {}, owners: [] };
const vin = 'sample-owned-car';
const alice = { id: 'alice', name: 'Alice', universe: UNIVERSE.id, cash: 0, bank: 100 };
const readWallet = (): CharacterProgress => JSON.parse(readFileSync(walletFile, 'utf8'));
const boxSize = () => loadRoom('NEXT')!.stashes!.find(([key]) => key.startsWith('character:alice|deposit|'))?.[1].length;

function joinAndStop() {
  const room = new Room('NEXT', base.seed);
  room.stop();
  const browser = mode === 'ack' || mode === 'confirmed' ? readWallet() : {};
  const character = sanitizeCharacter({ ...alice, ...browser })!;
  let last: CharacterProgress | undefined;
  const player = room.join(alice.name, { send(raw) {
    const msg = JSON.parse(raw);
    if (msg.t === 'save') last = msg.p;
  }, close() {} }, character);
  if (mode === 'blocked') {
    assert.equal(typeof player, 'string');
    assert.equal(room.size, 0);
    assert.equal(last, undefined);
  } else {
    assert.equal(typeof player, 'object');
    assert.equal(last!.bank, 1600);
    const storage = new Map([['gridlock.characters.v3', JSON.stringify([character])]]);
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
      getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v),
    } });
    saveProgress(alice.id, last!);
    writeFileSync(walletFile, JSON.stringify(loadCharacters()[0]));
  }
  process.exit(0);
}

if (mode) joinAndStop();

function child(step: string) {
  const result = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(import.meta.url), step, dir], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.error?.message ?? result.stderr);
}

try {
  saveRoom('GONE', { ...base, owners: [[1, 'character:alice', 1500, 'House'], [2, 'character:bob', 2300, 'Shop']],
    stashes: [['character:alice|deposit|6x6', [[0, 0, 0, { i: ITEMS[0].id, b: 1 }]]]],
    vehicles: [{ vin, model: VEHICLES.find((v) => !v.comesWhenCalled)!.id, color: 0, hp: 100, angle: 0,
      at: { x: 1, y: 1 }, parked: { x: 1, y: 1 }, owner: 'player:character:alice', taken: false, reported: false, disguised: false }] });
  const blocked = characterPath('handover', 'bob', UNIVERSE.id) + '.d';
  writeFileSync(blocked, 'mailbox unavailable');
  assert.throws(() => deleteSaved('GONE', 'Old Town'));
  assert.ok(loadRoom('GONE'));
  assert.equal(gameGone('GONE'), false);
  assert.deepEqual(transfersFor('alice', 'NEXT', 0, new Set()), []);
  rmSync(blocked);
  assert.equal(deleteSaved('GONE', 'Old Town'), null);
  assert.equal(deleteSaved('GONE', 'Old Town'), null);
  assert.equal(transfersFor('bob', 'NEXT', 0, new Set())[0].refund, 2300);
  console.log('Partial deletion leaves the source playable and staged payouts unavailable until retry.');

  saveRoom('NEXT', base);
  mkdirSync(roomFile('NEXT') + '.bak');
  child('blocked');
  assert.equal(loadRoom('NEXT')!.receivedTransfers, undefined);
  rmSync(roomFile('NEXT') + '.bak', { recursive: true });
  child('restart');
  assert.equal(boxSize(), 1);
  assert.equal(loadRoom('NEXT')!.vehicles!.filter((v) => v.vin === vin).length, 1);
  assert.equal(readWallet().handoverReceipts!.length, 1);
  child('lost-browser-write'); // balance still 100; network dropped before the browser saved it
  child('ack'); // this time it kept both the money and the receipt
  child('confirmed');
  assert.equal(boxSize(), 1);
  assert.equal(readWallet().handoverReceipts, undefined);
  writeFileSync(roomFile('NEXT'), 'null'); // roll the room back to its pre-transfer backup
  child('confirmed');
  assert.equal(boxSize(), 1);
  assert.equal(loadRoom('NEXT')!.vehicles!.filter((v) => v.vin === vin).length, 1);
  const other = transfersFor('alice', 'ELSE', 0, new Set());
  assert.ok(other.every((g) => !g.deposit && !g.refund));
  console.log('Crash before or after destination save preserves one item, one VIN and the original $1,500 refund.');

  assert.equal(deleteSaved('NEXT', 'Second Town'), null);
  const rerouted = transfersFor('alice', 'ELSE', 0, new Set());
  assert.equal(rerouted.filter((g) => g.deposit).length, 1);
  assert.equal(rerouted.filter((g) => g.deposit)[0].parcel.vehicles[0].vin, vin);
  assert.equal(transfersFor('bob', 'ELSE', 0, new Set())[0].deposit, true);
  writeCharacterFile('handover', 'legacy', { refund: 17, notes: [], vehicles: [], stashes: [] });
  const legacy = transfersFor('legacy', 'ELSE', 0, new Set());
  assert.ok(legacy[0].deposit && legacy[0].refund === 17);
  assert.deepEqual(transfersFor('legacy', 'ELSE', Date.now() + 1000, new Set()), []);
  console.log('Deleting the receiving room reroutes goods once. Older pending transfers still work.');

  for (const bad of ['null', '[]', '{}', '{"profiles":[]}']) {
    saveRoom('BACK', base);
    saveRoom('BACK', { ...base, gameMinutes: 845 });
    writeFileSync(roomFile('BACK'), bad);
    assert.equal(loadRoom('BACK')!.gameMinutes, 720);
    writeFileSync(roomFile('BACK'), bad); // also test rotation without opening the room first
    saveRoom('BACK', { ...base, gameMinutes: 900 });
    assert.equal(JSON.parse(readFileSync(roomFile('BACK') + '.bak', 'utf8')).gameMinutes, 720);
  }
  console.log('Malformed room headers recover from backup and cannot displace a good backup during rotation.');

  // A deletion must use the final in-memory balance, even when closing the empty room fails once.
  saveRoom('SAFE', base);
  writeGameRecord('SAFE', { host: alice.id });
  const lobby = new Lobby();
  const live = new LocalRoom('SAFE', base.seed);
  live.room.stop();
  live.room.econ.owners.set(1, 'character:alice');
  live.room.business.safes.set(1, 5700);
  const rooms = (lobby as unknown as { rooms: Map<string, LocalRoom> }).rooms;
  rooms.set('SAFE', live);
  mkdirSync(roomFile('SAFE') + '.bak');
  await assert.rejects(lobby.deleteGame('SAFE', alice.id, 'Safe Town'));
  assert.equal(rooms.get('SAFE'), live);
  assert.equal(gameGone('SAFE'), false);
  rmSync(roomFile('SAFE') + '.bak', { recursive: true });
  assert.equal(await lobby.deleteGame('SAFE', alice.id, 'Safe Town'), null);
  const savedSafe = transfersFor(alice.id, 'ELSE', 0, new Set()).find((t) => t.parcel.notes.some((n) => n.includes('Safe Town')));
  assert.ok(savedSafe && savedSafe.refund >= 5700);
  console.log('Failed deletion keeps the live room until its latest property and safe balance can be settled.');

  // Use the production worker proxy. Block only its final rename after it has seated the player.
  saveRoom('REAL', base);
  writeGameRecord('REAL', { host: alice.id });
  const worker = new WorkerRoom({ code: 'REAL', universe: UNIVERSE.id });
  const result = await worker.join('Guest', { send() {}, close() {} }, undefined);
  assert.ok('seat' in result);
  mkdirSync(roomFile('REAL') + '.bak', { recursive: true });
  await assert.rejects(worker.close());
  assert.equal(existsSync(roomFile('REAL')), true);
  assert.equal(loadRoom('REAL')!.profiles['guest:guest'], undefined);
  rmSync(roomFile('REAL') + '.bak', { recursive: true });
  await worker.close();
  assert.ok(loadRoom('REAL')!.profiles['guest:guest']);
  console.log('The live worker rejects a failed final save, then successfully saves the same room on retry.');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
