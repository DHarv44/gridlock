// Renaming a character (the server's copy: accountRoutes.ts edit, server/characters.ts nameChange):
// names checked and unique, case-only edits, story missions that knew the old name, late saves that
// mustn't roll a rename back, rejoining under the new name, and starting over.
import assert from 'node:assert/strict';
import { DEFAULT_LOOK, RULES, STORY, UNIVERSE, type CharacterSave } from '../src/shared/packs';
import { Room } from '../src/server/room';
import { nameChange, sanitizeCharacter } from '../src/server/characters';
import { MemoryStore } from '../src/server/db/memoryStore';
import { startedOver } from '../src/server/startOver';

const store = new MemoryStore();
const { id: account } = await store.createAccount();
const make = async (name: string, id: string) => {
  const c = await store.createCharacter(account, { id, universe: UNIVERSE.id, name, look: DEFAULT_LOOK, created: 1, lastPlayed: 1, cash: RULES.startCash, bank: 0, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {} });
  if (typeof c === 'string') throw Error(c);
  return c;
};
const a = await make('Rook', 'a000000000000001'), b = await make('Finch', 'b000000000000002');
const card = async () => (await store.ownedCharacter(account, a.id))!;
/** The Characters screen's rename: null when done, or why not. */
const rename = async (name: string): Promise<string | null> => {
  const named = nameChange(await card(), name);
  if (!named) return 'not a name';
  return store.editCharacter(account, a.id, { ...named, look: DEFAULT_LOOK });
};
assert.ok(await rename('Finch'), 'another character has that name');
assert.ok(await rename('finch'), 'names are unique ignoring case');
assert.ok(await rename('!'));
assert.equal(await rename('ROOK'), null);
assert.equal((await card()).name, 'ROOK');
assert.equal((await card()).identity, undefined, 'a case-only change is just the name');
await rename('Jay');
assert.deepEqual((await card()).identity, { changes: 1, namesAt: {} });
// A dismissal earned on an older version, before snapshots kept the name.
const fired = { ...(await card()), cash: 830, met: ['story:1.6'] };
await store.writeCharacter({ id: a.id, universe: UNIVERSE.id, progress: fired });
await rename('Wren');
assert.deepEqual((await card()).identity, { changes: 2, namesAt: { '1.6': 'Jay' } });
assert.equal((await card()).cash, 830);
const rejoined = sanitizeCharacter(await card());
assert.deepEqual(rejoined?.identity, (await card()).identity);
assert.equal(rejoined?.id, a.id);
assert.equal(rejoined?.originalName?.toLowerCase(), 'rook');
const room = new Room('ALIS', 101);
room.stop();
const mission = { ...STORY[0], id: 'alias-check', needs: ['1.6'], aliasAfter: '1.6' };
STORY.push(mission);
try {
  const player = room.join('ignored', { send: () => {}, close: () => {} }, rejoined!);
  if (typeof player === 'string') throw Error(player);
  room.stop();
  const offered = () => room.story.open(player).includes(mission);
  assert.ok(offered(), 'returning under a new name unlocks the mission');
  player.name = 'JAY';
  assert.ok(!offered(), 'the name on the termination record cannot unlock the rehire');
  player.name = 'Wren';
  player.met.delete('story:1.6');
  assert.ok(!offered(), 'an alias alone cannot replace the firing');
  assert.equal(typeof room.join('other', { send: () => {}, close: () => {} }, { ...rejoined!, name: 'Other' }), 'string');
} finally {
  room.stop();
  STORY.pop();
}
await rename('Jay');
assert.equal((await card()).identity?.namesAt['1.6'], 'Jay');
await rename('Swift');
await store.writeCharacter({ id: a.id, universe: UNIVERSE.id, progress: { ...fired, identity: { changes: 1, namesAt: { '1.6': 'Jay' } } } });
assert.equal((await card()).identity?.changes, 4, 'a late save must not roll back a rename');
assert.equal((await card()).name, 'Swift');
assert.equal((await store.ownedCharacter(account, b.id))?.identity, undefined);
await store.resetCharacter(a.id, startedOver(await card()) as CharacterSave, Date.now());
assert.deepEqual((await card()).identity, { changes: 4, namesAt: {} }, 'a fresh story starts with a fresh employment record');
console.log('Verified character IDs, unique names, case-only edits, firing before and after a rename, rejoining, late saves and starting over.');
