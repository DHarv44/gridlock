// A room's backup save (the previous slot) is refreshed hourly, not with every save: a new game's
// first save has nothing to back up, its second keeps the first, later ones within the hour leave the
// backup alone, and the first save an hour on keeps the one before it.
// (Saves are kept in the process's memory store: scripts/saveStore.ts.)
import assert from 'node:assert/strict';

const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { saveText } = await import('../src/server/db/saveBody');
const { store } = await import('./saveStore');

const text = (slot: 'current' | 'previous') => {
  const s = store.savesSync('BKUP').find((x) => x.slot === slot);
  return s ? saveText(s.body) : undefined;
};
const room = new Room('BKUP', RULES.citySeed);
room.stop();
const step = async () => { for (let i = 0; i < 30; i++) room.tick(); await room.persist(); return text('current')!; };

const s1 = await step();
assert.equal(text('previous'), undefined, 'a first save has nothing to back up');
const s2 = await step();
assert.notEqual(s2, s1);
assert.equal(text('previous'), s1, 'the second keeps the first as the backup');
const s3 = await step();
assert.equal(text('previous'), s1, 'within the hour the backup stays');
const now = Date.now;
Date.now = () => now() + 3_600_001;
await step();
Date.now = now;
assert.equal(text('previous'), s3, 'an hour on, the save before is kept as the backup');
console.log('all save-backup checks passed');
process.exit(0);
