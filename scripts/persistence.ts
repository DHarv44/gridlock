// Exercise a browser disconnect, a room's save and its reopening through the normal room entry points.
// (Saves are kept in the process's memory store: scripts/saveStore.ts.)
import assert from 'node:assert/strict';
import type { CharacterProgress, CharacterSave } from '../src/shared/packs';
import type { S2C } from '../src/shared/protocol';

const { Room } = await import('../src/server/room');
const { SAVE_VERSION } = await import('../src/server/persist');
const { loadRoom, saveRoom } = await import('./saveStore');
const { sanitizeCharacter } = await import('../src/server/characters');
const { RULES, TABLES, UNIVERSE } = await import('../src/shared/packs');
const character = sanitizeCharacter({ name: 'Rook', id: 'rook-one', cash: 5000, universe: UNIVERSE.id })!;
let latest: CharacterProgress | undefined;
let connected = true;
function seat(room: InstanceType<typeof Room>, who?: CharacterSave) {
  const player = room.join('Rook', {
    send(data) {
      const msg: S2C = JSON.parse(data);
      if (connected && msg.t === 'save') latest = msg.p;
    },
    close() {},
  }, who);
  room.stop();
  if (typeof player === 'string') throw new Error(player);
  return player;
}

saveRoom('TEST', {
  version: SAVE_VERSION, universe: UNIVERSE.id, seed: RULES.citySeed, gameMinutes: 720,
  owners: [[3, 'character:rook-one']], profiles: { 'character:rook-one': { cash: 42, garage: [], owned: [3], deaths: 0 } },
});
const room = new Room('TEST', RULES.citySeed);
const pl = seat(room, character);
assert.deepEqual(pl.owned, [3], 'the owner keeps their property');
const poker = room.world.city.tables.find((t) => t.host === 'house' && TABLES[t.spec].game === 'holdem')!;
const ped = room.world.peds.get(pl.pid)!;
Object.assign(ped.body, poker.at);
room.onMessage(pl, { t: 'table', op: 'sit', table: poker.id, n: 1000 });
assert.equal(pl.cash, 4000);
room.tick();
assert.equal(latest?.cash, 5000, 'the saved balance counts the unplayed stack');
for (let i = 0; i < 120; i++) room.tick();
await room.persist();
const saved = latest!;
connected = false;
room.leave(pl);
assert.equal(saved.cash, pl.cash, 'the last save agrees with the server cash-out');
assert.equal(loadRoom('TEST')?.profiles[pl.ownerKey].cash, pl.cash);
connected = true;
const reopened = new Room('TEST', RULES.citySeed);
// Compare durable state one resident at a time. The codec drops the walk
// in progress and regenerates outings. A former walker may have arrived.
const raw = loadRoom('TEST')!.census!;
const original = room.census, restored = reopened.census;
for (const snapshot of [raw, restored]) {
  assert.equal(snapshot.residents.length, original.residents.length);
  assert.deepEqual({ ...snapshot, residents: [] }, { ...original, residents: [] });
}
for (const [i, person] of original.residents.entries()) {
  const { walk, outings, ...durable } = person;
  assert.deepEqual(raw.residents[i], durable, 'saved resident ' + person.id);
  const { occupiedLot, ...kept } = restored.residents[i];
  const { occupiedLot: was, ...stable } = durable;
  assert.deepEqual(kept, { ...stable, outings }, 'reopened resident ' + person.id);
  if (!walk) assert.equal(occupiedLot, was, 'resident location ' + person.id);
  else if (occupiedLot !== undefined) assert.ok(reopened.world.city.lots[occupiedLot], 'valid destination after a walk');
}
const namesake = seat(reopened, { ...character, id: 'rook-two' });
assert.deepEqual(namesake.owned, [], 'a different character with the same name has no claim');
reopened.leave(namesake);
const unsaved = seat(reopened);
assert.deepEqual(unsaved.owned, [], 'an unsaved player cannot inherit the character property');
reopened.leave(unsaved);
const back = seat(reopened, { ...character, ...saved, name: 'Returning Rook' });
assert.deepEqual(back.owned, [3], 'the character id recovers ownership after a rename and restart');
assert.equal(back.cash, pl.cash, 'reconnecting restores exactly the refundable balance');
const craps = reopened.world.city.tables.find((t) => TABLES[t.spec].game === 'craps')!;
Object.assign(reopened.world.peds.get(back.pid)!.body, craps.at);
const beforeBet = back.cash;
reopened.onMessage(back, { t: 'table', op: 'sit', table: craps.id });
reopened.onMessage(back, { t: 'table', op: 'bet', s: 'place', m: 6, n: 30 });
assert.equal(back.cash, beforeBet - 30);
reopened.tick();
assert.equal(latest?.cash, beforeBet, 'open craps stakes count in the saved balance');
reopened.onMessage(back, { t: 'table', op: 'leave' });
assert.equal(back.cash, beforeBet, 'leaving craps returns the stake exactly once');
reopened.leave(back);
console.log('Poker disconnect, saves, reopening and character-held property passed.');
