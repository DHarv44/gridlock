// Headless check of saving off the tick (server/roomSaver.ts, Room.saveSoon): a change asks for a
// save and no tick encodes or writes it whole; the save lands within seconds, reads back the same as
// one written at once; a save made now always wins over one still being written; and the room's
// change hooks (the hourly housing and ranch books) no longer save on the tick they fire on.
// `npx tsx scripts/save-off-tick.ts`
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-saves-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { roomFile } = await import('../src/server/persist');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

const room = new Room('SAVES', RULES.citySeed);
room.stop();
const joined = room.join('Saver', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
room.stop();
const f = roomFile('SAVES');
const read = () => JSON.parse(readFileSync(f, 'utf8'));
const stamp = () => { try { return statSync(f).mtimeMs; } catch { return 0; } };

// 1. A save made now (closing, a script) and one made off the tick read back the same.
room.persist();
const now = readFileSync(f, 'utf8');
const before = stamp();
room.saveSoon();
// The time each tick spends on the save (its phases as the tick marks them: Save capture, encoding,
// write), and the most any one tick spends.
let worst = 0, ticks = 0, last = 0, spent = 0;
const mark = (phase: string) => { const t = performance.now(); if (phase.startsWith('Save')) spent += t - last; last = t; };
for (; ticks < 30 * 12 && stamp() === before; ticks++) {
  spent = 0; last = performance.now();
  room.tick(mark);
  worst = Math.max(worst, spent);
  await wait(0); // the write finishes between ticks
}
check(stamp() !== before, `asked for, it's saved within seconds (${(ticks / 30).toFixed(1)} s of ticks)`);
const later = read(), first = JSON.parse(now);
check(later.census.residents.length === first.census.residents.length && later.census.households.length === first.census.households.length &&
  JSON.stringify(later.census.residents[7]) === JSON.stringify(first.census.residents[7]) && later.version === first.version && later.seed === first.seed,
`the same save as one written at once (${later.census.residents.length} residents, ${later.census.households.length} households)`);
check(Object.keys(later).sort().join() === Object.keys(first).sort().join() && Object.keys(later.census).sort().join() === Object.keys(first.census).sort().join(), 'with every part in it');

// 2. No tick does the whole save: the worst while one is under way, against one made at once.
let whole = Infinity;
for (let k = 0; k < 3; k++) { const t = performance.now(); room.persist(); whole = Math.min(whole, performance.now() - t); }
console.log(`      the most a tick spends on the save ${worst.toFixed(1)} ms; a save made at once ${whole.toFixed(1)} ms`);
check(worst < whole / 2, 'no tick spends half as long on it as saving at once does');

// 3. A save made now beats one begun earlier still being written: the room's last word stands.
room.saveSoon();
for (let k = 0; k < 30 * 6; k++) room.tick(); // begun, encoded, the write not yet waited on
room.world.gameMinutes = 777;
room.persist();
await wait(300);
check(read().gameMinutes === 777, 'a save made now isn\'t overwritten by an older one finishing after it');

// 4. The hourly books' changes ask for a save; they don't make one on the tick.
const t0 = stamp();
room.housing?.onChange();
check(stamp() === t0, 'the housing market changing doesn\'t save on that tick');

console.log(failures ? `${failures} check(s) failed` : 'all save checks passed');
process.exit(failures ? 1 : 0);
