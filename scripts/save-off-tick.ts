// Headless check of saving off the tick (server/roomSaver.ts, Room.saveSoon): a change asks for a
// save and no tick encodes or writes it whole; the save lands within seconds, reads back the same as
// one written at once; a save made now always wins over one still being written; and the room's
// change hooks (the hourly housing and ranch books) no longer save on the tick they fire on.
// `npx tsx scripts/save-off-tick.ts`
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-saves-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { roomFile } = await import('../src/server/persist');
const { RoomSaver } = await import('../src/server/roomSaver');
const { RoomRecoveryError } = await import('../src/server/roomRecovery');
const { Lobby } = await import('../src/server/lobby');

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
// The time each tick spends on the save (its phases as the tick marks them: Save capture, encoding,
// write), and the most any one tick spends; and how many ticks until it's on disk.
let last = 0, spent = 0;
const mark = (phase: string) => { const t = performance.now(); if (phase.startsWith('Save')) spent += t - last; last = t; };
const offTick = async () => {
  const before = stamp();
  room.saveSoon();
  let worst = 0, ticks = 0;
  for (; ticks < 30 * 12 && stamp() === before; ticks++) {
    spent = 0; last = performance.now();
    room.tick(mark);
    worst = Math.max(worst, spent);
    await wait(0); // the write goes on between ticks
  }
  return { worst, ticks, saved: stamp() !== before };
};
const one = await offTick();
check(one.saved, `asked for, it's saved within seconds (${(one.ticks / 30).toFixed(1)} s of ticks)`);
const later = read(), first = JSON.parse(now);
check(Object.keys(later).sort().join() === Object.keys(first).sort().join() && Object.keys(later.census).sort().join() === Object.keys(first.census).sort().join(), 'with every part in it');
// Taken on the same tick, a save made off the tick and one made at once are the same, to the byte.
type RoomSave = import('../src/server/persist').RoomSave;
const captured = () => (room as unknown as { capture(): RoomSave }).capture();
const slow = new RoomSaver('SLOW'), fast = new RoomSaver('FAST');
slow.begin(captured());
fast.now(captured());
while (slow.busy) { slow.step(4); await wait(5); }
const a = readFileSync(roomFile('SLOW'), 'utf8'), b = readFileSync(roomFile('FAST'), 'utf8'), same = JSON.parse(a);
check(a === b, `the same save as one written at once (${same.census.residents.length} residents, ${same.census.households.length} households, ${same.vehicles.length} vehicles, ${(a.length / 1e6).toFixed(1)} MB)`);

// 2. No tick does the whole save: the worst while one is under way, against one made at once (each
// the best of three, so a garbage collection landing on a tick doesn't decide it).
let whole = Infinity, worst = one.worst;
for (let k = 0; k < 3; k++) { const t = performance.now(); room.persist(); whole = Math.min(whole, performance.now() - t); }
for (let k = 0; k < 2; k++) worst = Math.min(worst, (await offTick()).worst);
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

// 5. A save is of one moment: what changes inside a resident or household while it's being encoded
// (rent paid: the tenant's owed; feelings) isn't in it.
const census = room.census!;
const home = census.households.find((h) => !h.gone)!, someone = census.residents.find((r) => !r.deceased)!;
home.tenant = { key: 'moment', rent: 40, owed: 120 };
someone.feelings = { moment: 10 };
const moment = new RoomSaver('MOMENT');
moment.begin((room as unknown as { capture(): RoomSave }).capture());
home.tenant.owed = 0; someone.feelings.moment = 90; // paid up, and pleased, on the ticks after
while (moment.busy) { moment.step(4); await wait(5); }
const kept = JSON.parse(readFileSync(roomFile('MOMENT'), 'utf8'));
check(kept.census.households[home.id - 1].tenant?.owed === 120 && kept.census.residents[census.residents.indexOf(someone)].feelings?.moment === 10,
  'changes made while a save is encoded aren\'t in it (rent owed, feelings as they were)');
delete home.tenant;

// 6. A write that fails leaves no temp file behind (here the save's place is taken by a folder).
const broken = roomFile('BROKEN');
mkdirSync(join(broken, 'in-the-way'), { recursive: true });
mkdirSync(join(broken + '.bak', 'in-the-way'), { recursive: true }); // (so it can't be kept as the last good save either)
const temps = () => readdirSync(dirname(broken)).filter((n) => n.endsWith('.tmp'));
let failed = 0;
const warn = console.warn;
console.warn = () => { failed++; };
const failing = new RoomSaver('BROKEN'), save = (room as unknown as { capture(): RoomSave }).capture();
let threw = false;
try { failing.now(save); } catch { threw = true; }
failing.begin(save);
while (failing.busy) { failing.step(4); await wait(5); }
console.warn = warn;
check(threw && failed === 1 && !temps().length, `a failed save leaves no temp file behind (${failed} failed, ${temps().length} left)`);

// 7. Shutting down: one room failing to close doesn't stop the others saving.
const closed: string[] = [];
const lobby = Object.assign(new Lobby(), { rooms: new Map<string, { close(): void }>([
  ['AAAA', { close: () => { closed.push('AAAA'); } }],
  ['BAD1', { close: () => { throw new Error('broken'); } }],
  ['CCCC', { close: () => { closed.push('CCCC'); } }],
]) }) as InstanceType<typeof Lobby>;
console.warn = () => {};
let closeError = false;
try { await lobby.closeAll(); } catch (err) { closeError = err instanceof AggregateError; }
console.warn = warn;
check(closeError && lobby.stats().rooms === 1 && closed.join() === 'AAAA,CCCC', `one room failing to close, the rest still close (${closed.join(', ')})`);

// 8. A damaged save (cut short, garbled) never wipes the room: it opens from the last good save,
// and the damaged file is kept as it was, never written over.
const wf = roomFile('WIPE'), inDir = (n: string) => join(dirname(wf), n);
const damaged = () => readdirSync(dirname(wf)).filter((n) => n.startsWith(basename(wf) + '.corrupt-') || n.startsWith(basename(wf) + '.bak.corrupt-'));
const savedNow = () => JSON.parse(readFileSync(wf, 'utf8'));
const lived = new Room('WIPE', RULES.citySeed);
lived.stop();
lived.join('Keeper', { send: () => {}, close: () => {} });
lived.stop();
lived.world.gameMinutes = 600; lived.persist();
lived.world.gameMinutes = 700; lived.persist();
check(existsSync(wf + '.bak') && JSON.parse(readFileSync(wf + '.bak', 'utf8')).gameMinutes === 600 && savedNow().gameMinutes === 700,
  'each save keeps the one before it as the last good save (.bak)');
const full = readFileSync(wf, 'utf8'), cut = full.slice(0, full.length >> 1);
writeFileSync(wf, cut);
const shout = console.error;
console.error = () => {};
const reopened = new Room('WIPE', RULES.citySeed);
reopened.stop();
const aside = damaged();
check(reopened.world.gameMinutes === 600 && reopened.census!.residents.length > 0, 'a save cut short: the room opens from the last good save');
check(aside.length === 1 && readFileSync(inDir(aside[0]), 'utf8') === cut, `and the damaged file is kept as it was (${aside[0]})`);
reopened.persist();
check(readFileSync(inDir(aside[0]), 'utf8') === cut && Object.keys(savedNow().profiles).length > 0 && savedNow().gameMinutes === 600,
  'its next save writes the room as it was (players and all), the damaged file untouched');
// Both damaged: refuse to create a replacement world, keeping both files for recovery.
writeFileSync(wf, '{"version":'); writeFileSync(wf + '.bak', '');
let refused = false;
try { new Room('WIPE', RULES.citySeed); } catch (err) { refused = err instanceof RoomRecoveryError; }
console.error = shout;
const originals = damaged().map((name) => readFileSync(inDir(name), 'utf8'));
check(refused && damaged().length === 3 && !existsSync(wf) && !existsSync(wf + '.bak')
  && originals.includes('{"version":') && originals.includes('') && originals.includes(cut),
  `both damaged: no replacement world, all original bytes kept (${damaged().length} kept)`);

console.log(failures ? `${failures} check(s) failed` : 'all save checks passed');
process.exit(failures ? 1 : 0);
