// Faults at both ends of a deleted-game transfer (db/store.ts deleteWorld, joinPass, saveWorld): a
// store that fails a call when told to, and rooms dropped without a save, as a stopped server would.
// What a deleted game held for a player turns up exactly once: claimed by the game they join, recorded
// by that game's next save, handed again if it crashed before saving, rerouted if it's deleted first.
import assert from 'node:assert/strict';
import { ITEMS, RULES, UNIVERSE, VEHICLES } from '../src/shared/packs';
import { Lobby } from '../src/server/lobby';
import { LocalRoom } from '../src/server/roomHost';
import { sanitizeCharacter } from '../src/server/characters';
import { settleForDelete } from '../src/server/deleteGame';
import { SAVE_VERSION, parseSave, type RoomSave } from '../src/server/persist';
import { Room } from '../src/server/room';
import { WorkerRoom } from '../src/server/workerRoom';
import { MemoryStore } from '../src/server/db/memoryStore';
import { directStorage, type RoomEnv } from '../src/server/db/roomStorage';
import { gzBytes, saveText } from '../src/server/db/saveBody';
import type { WorldSave } from '../src/server/db/types';

/** A memory store that fails the next call of each method named in `fail`, or every call while `down`. */
class FaultyStore extends MemoryStore {
  fail = new Set<string>();
  down = false;
  private trip(what: string) { if (this.fail.delete(what) || this.down) throw new Error(`${what}: the database is down`); }
  override async saveWorld(s: WorldSave) { this.trip('saveWorld'); return super.saveWorld(s); }
  override async deleteWorld(...a: Parameters<MemoryStore['deleteWorld']>) { this.trip('deleteWorld'); return super.deleteWorld(...a); }
}

const store = new FaultyStore();
const base: RoomSave = { version: SAVE_VERSION, universe: UNIVERSE.id, seed: RULES.citySeed, gameMinutes: 720, profiles: {}, owners: [] };
const put = (code: string, save: RoomSave, host: string | null = 'alice') => { void store.createWorld(code, UNIVERSE.id, host); store.putSync(code, UNIVERSE.id, JSON.stringify(save), save.version); };
const latest = (code: string) => store.parsedSync(code) as RoomSave | null;
const vin = 'sample-owned-car';
const alice = { id: 'alice', name: 'Alice', universe: UNIVERSE.id, cash: 0, bank: 100 };
const envOf = (code: string): RoomEnv => ({ saves: store.savesSync(code), startOvers: store.startOversSync(code), storage: directStorage(store, code) });
const boxSize = (code: string) => latest(code)!.stashes!.find(([key]) => key.startsWith('character:alice|deposit|'))?.[1].length;
const vinCount = (code: string) => latest(code)!.vehicles!.filter((v) => v.vin === vin).length;

/** Alice joins `code` as it opens from its saves; her bank once in. The room's dropped without a save
 *  (a crash) unless `save`. */
async function aliceJoins(code: string, save: boolean): Promise<number> {
  const room = new Room(code, base.seed, undefined, undefined, undefined, false, envOf(code));
  room.stop();
  const pl = room.join(alice.name, { send() {}, close() {} }, sanitizeCharacter(alice)!, store.joinPassSync(alice.id, UNIVERSE.id, code));
  assert.equal(typeof pl, 'object');
  const bank = (pl as { bank: number }).bank;
  if (save) await room.persist();
  return bank;
}

// 1. A deletion that fails leaves the game playable and stages nothing; once retried it's done, once.
put('GONE', { ...base, owners: [[1, 'character:alice', 1500, 'House'], [2, 'character:bob', 2300, 'Shop']],
  stashes: [['character:alice|deposit|6x6', [[0, 0, 0, { i: ITEMS[0].id, b: 1 }]]]],
  vehicles: [{ vin, model: VEHICLES.find((v) => !v.comesWhenCalled)!.id, color: 0, hp: 100, angle: 0,
    at: { x: 1, y: 1 }, parked: { x: 1, y: 1 }, owner: 'player:character:alice', taken: false, reported: false, disguised: false }] });
store.fail.add('deleteWorld');
await assert.rejects(store.deleteWorld('GONE', 'Old Town', settleForDelete('Old Town')));
assert.ok(latest('GONE') && !store.worldSync('GONE')!.deleted);
assert.deepEqual(store.unrecorded('alice'), []);
assert.equal(await store.deleteWorld('GONE', 'Old Town', settleForDelete('Old Town')), null);
assert.equal(await store.deleteWorld('GONE', 'Old Town', settleForDelete('Old Town')), null);
assert.equal(store.unrecorded('bob').length, 1);
assert.equal(store.unrecorded('bob')[0].refund, 2300);
console.log('A failed deletion leaves the game playable and nothing handed out until it\'s retried; deleting again does nothing.');

// 2. Alice joins NEXT: the room crashes before saving, so the goods are handed again; then saved, once.
put('NEXT', base);
assert.equal(await aliceJoins('NEXT', false), 1600);
assert.equal(store.joinPassSync(alice.id, UNIVERSE.id, 'ELSE').handovers.length, 0, 'claimed by NEXT: not another game\'s');
assert.equal(await aliceJoins('NEXT', false), 100, 'the refund is paid once');
store.fail.add('saveWorld');
const failing = new Room('NEXT', base.seed, undefined, undefined, undefined, false, envOf('NEXT'));
failing.stop();
failing.join(alice.name, { send() {}, close() {} }, sanitizeCharacter(alice)!, store.joinPassSync(alice.id, UNIVERSE.id, 'NEXT'));
await assert.rejects(failing.persist());
assert.equal(store.unrecorded('alice').length, 1, 'a save that failed records nothing');
await aliceJoins('NEXT', true);
assert.equal(boxSize('NEXT'), 1);
assert.equal(vinCount('NEXT'), 1);
assert.equal(store.unrecorded('alice').length, 0);
const reopened = new Room('NEXT', base.seed, undefined, undefined, undefined, false, envOf('NEXT'));
reopened.stop();
reopened.join(alice.name, { send() {}, close() {} }, sanitizeCharacter(alice)!, store.joinPassSync(alice.id, UNIVERSE.id, 'NEXT'));
await reopened.persist();
assert.equal(boxSize('NEXT'), 1);
assert.equal(vinCount('NEXT'), 1);
assert.equal(store.joinPassSync(alice.id, UNIVERSE.id, 'ELSE').handovers.length, 0);
console.log('A crash before or after the receiving game saves keeps one item, one car and the one refund.');

// 3. Deleting the receiving game reroutes what it holds, once; a start-over drops what came before it.
assert.equal(await store.deleteWorld('NEXT', 'Second Town', settleForDelete('Second Town')), null);
const rerouted = store.joinPassSync(alice.id, UNIVERSE.id, 'ELSE').handovers.filter((g) => g.from === 'NEXT');
assert.equal(rerouted.length, 1);
assert.equal(rerouted[0].stashes.length, 1);
assert.deepEqual(rerouted[0].vehicles.map((v) => v.vin), [vin]);
assert.equal(store.joinPassSync('bob', UNIVERSE.id, 'ELSE').handovers.length, 1);
store.stage('OLD', 'legacy', UNIVERSE.id, { refund: 17, notes: [], vehicles: [], stashes: [] }, 1000);
await store.markStartedOver('legacy', UNIVERSE.id, 2000);
assert.equal(store.joinPassSync('legacy', UNIVERSE.id, 'ELSE').handovers.length, 0);
console.log('Deleting the receiving game reroutes its goods once. A start-over drops older ones.');

// 4. A damaged current save: the game opens from the previous one, and its next save doesn't push the
// good previous one out.
for (const bad of ['null', '[]', '{}', '{"profiles":[]}']) {
  put('BACK', base);
  put('BACK', { ...base, gameMinutes: 845 });
  store.saveSync({ code: 'BACK', universe: UNIVERSE.id, version: SAVE_VERSION, body: { json: bad }, rotate: false, characters: [], handovers: [] });
  const room = new Room('BACK', base.seed, undefined, undefined, undefined, false, envOf('BACK'));
  room.stop();
  assert.equal(room.world.gameMinutes, 720);
  await room.persist();
  const prev = store.savesSync('BACK').find((s) => s.slot === 'previous')!;
  assert.equal(parseSave(saveText(prev.body))!.gameMinutes, 720);
}
console.log('Damaged saves recover from the previous one and can\'t push a good one out.');

// 5. A deletion settles the live room's final balances, even when closing it fails once.
put('SAFE', base);
const lobby = new Lobby({ store });
const live = new LocalRoom('SAFE', base.seed, undefined, undefined, undefined, false, envOf('SAFE'));
live.room.stop();
live.room.econ.owners.set(1, 'character:alice');
live.room.business.safes.set(1, 5700);
const rooms = (lobby as unknown as { rooms: Map<string, LocalRoom> }).rooms;
rooms.set('SAFE', live);
store.fail.add('saveWorld');
await assert.rejects(lobby.deleteGame('SAFE', alice.id, 'Safe Town'));
assert.equal(rooms.get('SAFE'), live);
assert.ok(!store.worldSync('SAFE')!.deleted);
assert.equal(await lobby.deleteGame('SAFE', alice.id, 'Safe Town'), null);
const safe = store.joinPassSync(alice.id, UNIVERSE.id, 'ELSE2').handovers.find((t) => t.notes.some((n) => n.includes('Safe Town')));
assert.ok(safe && safe.refund >= 5700);
console.log('A failed deletion keeps the live room until its latest places and safe balance can be settled.');

// 6. A game in its own thread: a failed final save is reported, and the same room saves on retry.
put('REAL', base);
const worker = new WorkerRoom({ code: 'REAL', universe: UNIVERSE.id, startOvers: {}, saves: store.savesSync('REAL').map((s) => ({ slot: s.slot, gz: gzBytes(s.body) })) }, store);
const result = await worker.join('Guest', { send() {}, close() {} }, undefined);
assert.ok('seat' in result);
store.down = true; // (the join's own save, still under way in the thread, fails too)
await assert.rejects(worker.close());
assert.equal(latest('REAL')!.profiles['guest:guest'], undefined);
store.down = false;
await worker.close();
assert.ok(latest('REAL')!.profiles['guest:guest']);
console.log('A game\'s thread reports a failed final save, then saves the same room on retry.');
process.exit(0);
