import assert from 'node:assert/strict';
import { DEFAULT_LOOK, STORY } from '../src/shared/packs';
import { createCharacter, loadCharacters, saveProgress, startOverCharacter, updateLook } from '../src/client/lobby/characterStore';
import { Room } from '../src/server/room';
import { sanitizeCharacter } from '../src/server/characters';

const disk = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: (key: string) => disk.get(key) ?? null, setItem: (key: string, value: string) => disk.set(key, value),
} });
const a = createCharacter('Rook', DEFAULT_LOOK), b = createCharacter('Finch', DEFAULT_LOOK);
if (typeof a === 'string' || typeof b === 'string') throw Error('Expected two characters');
const card = () => loadCharacters().find(c => c.id === a.id)!;
const rename = (name: string) => updateLook(a.id, DEFAULT_LOOK, undefined, name);
assert.ok(rename('Finch'));
assert.ok(rename('!'));
assert.equal(rename('ROOK'), undefined);
assert.equal(card().identity, undefined);
rename('Jay');
assert.deepEqual(card().identity, { changes: 1, namesAt: {} });
const fired = { ...card(), cash: 830, met: ['story:1.6'] };
saveProgress(a.id, fired); // A dismissal earned on an older version, before snapshots kept the name.
rename('Wren');
assert.deepEqual(card().identity, { changes: 2, namesAt: { '1.6': 'Jay' } });
assert.equal(card().cash, 830);
const rejoined = sanitizeCharacter(card());
assert.deepEqual(rejoined?.identity, card().identity);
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
rename('Jay');
assert.equal(card().identity?.namesAt['1.6'], card().name);
rename('Swift');
saveProgress(a.id, { ...fired, identity: { changes: 1, namesAt: { '1.6': 'Jay' } } });
assert.equal(card().identity?.changes, 4, 'a late save must not roll back a rename');
assert.equal(card().name, 'Swift');
assert.equal(loadCharacters().find(c => c.id === b.id)?.identity, undefined);
startOverCharacter(a.id);
assert.deepEqual(card().identity, { changes: 4, namesAt: {} }, 'a fresh story starts with a fresh employment record');
console.log('Verified character IDs, name validation, case-only edits, firing before and after a rename, rejoining, late saves and starting over.');
