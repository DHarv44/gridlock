// Headless check of saving off the tick (server/roomSaver.ts, Room.saveSoon): a change asks for a
// save and no tick encodes or hands it over whole; the save lands within seconds, reads back the same
// as one made at once; a save made now always wins over one still being written; and the room's
// change hooks (the hourly housing and ranch books) no longer save on the tick they fire on. And a
// damaged save never wipes a room (roomRecovery.ts): it opens from the previous one.
// `npx tsx scripts/save-off-tick.ts`
import assert from 'node:assert/strict';
import { parseSave, SAVE_VERSION } from '../src/server/persist';
const { Room } = await import('../src/server/room');
const { RULES, UNIVERSE } = await import('../src/shared/packs');
const { RoomSaver } = await import('../src/server/roomSaver');
const { RoomRecoveryError } = await import('../src/server/roomRecovery');
const { Lobby } = await import('../src/server/lobby');
const { localEnv, textSink } = await import('../src/server/db/roomStorage');
const { joinParts } = await import('../src/server/db/saveBody');
const { slotText, store } = await import('./saveStore');
type RoomSave = import('../src/server/persist').RoomSave;
type RoomEnv = import('../src/server/db/roomStorage').RoomEnv;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** A room's env that counts the saves it hands the store. */
let handed = 0;
const counted = (code: string): RoomEnv => {
  const env = localEnv(code);
  return { ...env, storage: { ...env.storage, saveSink: () => { const s = env.storage.saveSink(); return { ...s, end: (extras) => { handed++; return s.end(extras); } }; } } };
};
const room = new Room('SAVES', RULES.citySeed, undefined, undefined, undefined, false, counted('SAVES'));
room.stop();
const initialTime = room.world.time;
let initialized = false, readyAtWelcome = false;
room.world.traceStep = (_, op) => { if (op === 'Fixed spawns') initialized = true; };
const joined = room.join('Saver', { send: data => {
  if (JSON.parse(data).t === 'welcome') readyAtWelcome = initialized;
}, close: () => {} });
room.world.traceStep = undefined;
check(readyAtWelcome && room.world.time === initialTime, 'the first district loads before welcome without advancing game time');
if (typeof joined === 'string') throw new Error(joined);
room.stop();
const read = () => JSON.parse(slotText('SAVES', 'current')!);

// 1. A save made now (closing, a script) and one made off the tick read back the same.
await room.persist();
const now = slotText('SAVES', 'current')!;
// The time each tick spends on the save (its phases as the tick marks them: Save capture, encoding,
// write), and the most any one tick spends; and how many ticks until it's handed over.
let last = 0, spent = 0;
const mark = (phase: string) => { const t = performance.now(); if (phase.startsWith('Save')) spent += t - last; last = t; };
const offTick = async () => {
  const before = handed;
  room.saveSoon();
  let worst = 0, ticks = 0;
  for (; ticks < 30 * 26 && handed === before; ticks++) { // (asked for: within 20 s of the last save, room.ts SOON_S)
    spent = 0; last = performance.now();
    room.tick(mark);
    worst = Math.max(worst, spent);
    await wait(0); // the write goes on between ticks
  }
  return { worst, ticks, saved: handed !== before };
};
const one = await offTick();
check(one.saved, `asked for, it's saved within seconds (${(one.ticks / 30).toFixed(1)} s of ticks)`);
const later = read(), first = JSON.parse(now);
check(Object.keys(later).sort().join() === Object.keys(first).sort().join() && Object.keys(later.census).sort().join() === Object.keys(first.census).sort().join(), 'with every part in it');
// Taken on the same tick, a save made off the tick and one made at once are the same, to the byte.
const captured = () => (room as unknown as { capture(): RoomSave }).capture();
const written = new Map<string, string>();
const saverFor = (code: string) => new RoomSaver<object>(code, () => textSink(async (texts) => { written.set(code, joinParts(texts)); }));
const slow = saverFor('SLOW'), fast = saverFor('FAST');
slow.begin(captured(), {});
await fast.now(captured(), {});
while (slow.busy) { slow.step(4); await wait(5); }
const a = written.get('SLOW')!, b = written.get('FAST')!, same = JSON.parse(a);
check(a === b, `the same save as one written at once (${same.census.residents.length} residents, ${same.census.households.length} households, ${same.vehicles.length} vehicles, ${(a.length / 1e6).toFixed(1)} MB)`);

const legacy = JSON.stringify({ ...captured(), version: 20 });
const migrated = parseSave(legacy)!;
assert.equal(migrated.version, SAVE_VERSION);
assert.deepEqual(migrated.census, JSON.parse(legacy).census);
// (Residents' walks and outings aren't saved: re-planned on load, residentCodec.ts.)
// Resident by resident, so a difference reads as one, not a diff of megabytes.
const saved = parseSave(a)!.census!, held = migrated.census!;
assert.ok(saved.residents.every((r) => r.walk === undefined && r.outings === undefined), 'no walks or outings in a save');
assert.equal(saved.residents.length, held.residents.length);
saved.residents.forEach((r, i) => { const { walk: _w, outings: _o, ...k } = held.residents[i]; assert.deepEqual(r, k, `resident ${i}`); });
assert.deepEqual({ ...saved, residents: [] }, { ...held, residents: [] });
assert.deepEqual(parseSave(a)!.vehicles, migrated.vehicles);
const flagged = captured();
const car = flagged.vehicles![0] = { ...flagged.vehicles![0] };
car.taken = car.reported = true;
car.disguised = false;
await saverFor('FLAGS').now(flagged, {});
const savedFlags = written.get('FLAGS')!;
assert.equal(JSON.parse(savedFlags).vehicles[0].disguised, undefined);
const restoredCar = parseSave(savedFlags)!.vehicles![0];
assert(restoredCar.taken && restoredCar.reported && restoredCar.disguised === false);
assert.notEqual(restoredCar.at, restoredCar.parked);


// 2. No tick does the whole save: the worst while one is under way, against one made at once (each
// the best of three, so a garbage collection landing on a tick doesn't decide it).
let whole = Infinity, worst = one.worst;
for (let k = 0; k < 3; k++) { const t = performance.now(); void room.persist(); whole = Math.min(whole, performance.now() - t); }
for (let k = 0; k < 2; k++) worst = Math.min(worst, (await offTick()).worst);
console.log(`      the most a tick spends on the save ${worst.toFixed(1)} ms; a save made at once ${whole.toFixed(1)} ms`);
check(worst < whole / 2, 'no tick spends half as long on it as saving at once does');

// 3. A save made now beats one begun earlier still being written: the room's last word stands.
room.saveSoon();
for (let k = 0; k < 30 * 6; k++) room.tick(); // begun, encoded, the write not yet waited on
room.world.gameMinutes = 777;
await room.persist();
await wait(300);
check(read().gameMinutes === 777, 'a save made now isn\'t overwritten by an older one finishing after it');

// 4. The hourly books' changes ask for a save; they don't make one on the tick.
const h0 = handed;
room.housing?.onChange();
check(handed === h0, 'the housing market changing doesn\'t save on that tick');

// 5. A save is of one moment: what changes inside a resident or household while it's being encoded
// (rent paid: the tenant's owed; feelings) isn't in it.
const census = room.census!;
const home = census.households.find((h) => !h.gone)!, someone = census.residents.find((r) => !r.deceased)!;
home.tenant = { key: 'moment', rent: 40, owed: 120 };
someone.feelings = { moment: 10 };
someone.history = ['before'];
someone.savedBy = ['first'];
const moment = saverFor('MOMENT');
moment.begin((room as unknown as { capture(): RoomSave }).capture(), {});
someone.history.push('after');
delete someone.savedBy;
home.tenant.owed = 0; someone.feelings.moment = 90; // paid up, and pleased, on the ticks after
while (moment.busy) { moment.step(4); await wait(5); }
const kept = JSON.parse(written.get('MOMENT')!);
check(kept.census.households[home.id - 1].tenant?.owed === 120 && kept.census.residents[census.residents.indexOf(someone)].feelings?.moment === 10,
  'changes made while a save is encoded aren\'t in it (rent owed, feelings as they were)');
const oldResident = kept.census.residents[census.residents.indexOf(someone)];
check(oldResident.history.join() === 'before' && oldResident.savedBy.join() === 'first',
  'nested array edits and deleted fields preserve the captured row');
delete home.tenant;
await moment.now(captured(), {});
const latest = parseSave(written.get('MOMENT')!)!.census!;
const { walk: _walk, outings: _outings, ...unplanned } = JSON.parse(JSON.stringify(someone)); // (not saved)
assert.deepEqual(latest.residents[census.residents.indexOf(someone)], unplanned);
assert.equal(latest.households[home.id - 1].tenant, undefined);

// 6. A save the store refuses is reported (a save made now rejects, one off the tick is logged), the
// room remembers since when, and the next save that lands clears it.
let failed = 0, down = true;
const warn = console.warn;
console.warn = () => { failed++; };
const failing = new RoomSaver<object>('BROKEN', () => textSink(async () => { if (down) throw new Error('the database is down'); }));
const save = (room as unknown as { capture(): RoomSave }).capture();
let threw = false;
try { await failing.now(save, {}); } catch { threw = true; }
failing.begin(save, {});
while (failing.busy) { failing.step(4); await wait(5); }
console.warn = warn;
const since = failing.failingSince;
down = false;
await failing.now(save, {});
check(threw && failed === 1 && since > 0 && failing.failingSince === 0, `a refused save is reported, and the next one clears it (${failed} logged)`);

// 7. Shutting down: one room failing to close doesn't stop the others saving.
const closed: string[] = [];
const lobby = Object.assign(new Lobby(), { rooms: new Map<string, { close(): Promise<void> }>([
  ['AAAA', { close: async () => { closed.push('AAAA'); } }],
  ['BAD1', { close: async () => { throw new Error('broken'); } }],
  ['CCCC', { close: async () => { closed.push('CCCC'); } }],
]) }) as InstanceType<typeof Lobby>;
console.warn = () => {};
let closeError = false;
try { await lobby.closeAll(); } catch (err) { closeError = err instanceof AggregateError; }
console.warn = warn;
check(closeError && lobby.stats().rooms === 1 && closed.join() === 'AAAA,CCCC', `one room failing to close, the rest still close (${closed.join(', ')})`);

// 8. A damaged save (cut short, garbled) never wipes the room: it opens from the previous save, and
// its next save doesn't push that good one out.
const put = (json: string, rotate: boolean) => store.saveSync({ code: 'WIPE', universe: UNIVERSE.id, version: 0, body: { json }, rotate, characters: [], handovers: [] });
const minutesIn = (slot: 'current' | 'previous') => JSON.parse(slotText('WIPE', slot)!).gameMinutes;
const lived = new Room('WIPE', RULES.citySeed);
lived.stop();
lived.join('Keeper', { send: () => {}, close: () => {} });
lived.stop();
lived.world.gameMinutes = 600; await lived.persist();
lived.world.gameMinutes = 700; await lived.persist();
check(minutesIn('previous') === 600 && minutesIn('current') === 700, 'each save keeps the one before it as the previous save');
const full = slotText('WIPE', 'current')!, cut = full.slice(0, full.length >> 1);
put(cut, false);
const shout = console.error;
console.error = () => {};
const reopened = new Room('WIPE', RULES.citySeed);
reopened.stop();
check(reopened.world.gameMinutes === 600 && reopened.census!.residents.length > 0, 'a save cut short: the room opens from the previous save');
await reopened.persist();
check(minutesIn('previous') === 600 && Object.keys(JSON.parse(slotText('WIPE', 'current')!).profiles).length > 0 && minutesIn('current') === 600,
  'its next save writes the room as it was (players and all), and the good previous save stays');
// Both damaged: refuse to create a replacement world, keeping both for recovery.
put('{"version":', true);
put('', true);
let refused = false;
try { new Room('WIPE', RULES.citySeed, undefined, undefined, undefined, true); } catch (err) { refused = err instanceof RoomRecoveryError; }
console.error = shout;
check(refused && slotText('WIPE', 'current') === '' && slotText('WIPE', 'previous') === '{"version":',
  'both damaged: no replacement world, both saves kept as they were');

console.log(failures ? `${failures} check(s) failed` : 'all save checks passed');
process.exit(failures ? 1 : 0);
