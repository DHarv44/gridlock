// Disk selection and validation: no live server or real saves; no need to construct a city.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { calendarDayOf, calendarFor } from '../src/shared/calendar';
import { RULES } from '../src/shared/packs';
import { loadRoom, roomFile, SAVE_VERSION } from '../src/server/persist';
import { recoverRoomSave, RoomRecoveryError } from '../src/server/roomRecovery';
import { savedCalendar } from '../src/server/savedCalendar';
import { fixture } from './calendar-fixtures';

const previous = process.env.GRIDLOCK_DATA, root = mkdtempSync(join(tmpdir(), 'gridlock-calendar-select-'));
let checks = 0;
function test(name: string, check: (file: string) => void): void {
  const dir = join(root, String(++checks)); mkdirSync(dir); process.env.GRIDLOCK_DATA = dir;
  check(roomFile('DATE')); console.log('PASS ' + name);
}
const put = (file: string, data: unknown) => writeFileSync(file, JSON.stringify(data));
const recover = () => recoverRoomSave('DATE', RULES.citySeed, true);
try {
  test('compatible primary wins without touching backup', (file) => {
    const save = fixture(); put(file, save); writeFileSync(file + '.bak', '{bad');
    assert.deepEqual(recover().save, save); assert.equal(readFileSync(file + '.bak', 'utf8'), '{bad');
    assert.equal(readdirSync(process.env.GRIDLOCK_DATA!).length, 2);
  });
  for (const kind of ['version', 'seed'] as const) test(`${kind} reset retains calendar and archives original bytes`, (file) => {
    const save = { ...fixture(14), ...(kind === 'version' ? { version: SAVE_VERSION - 1 } : { seed: RULES.citySeed + 1 }) };
    put(file, save); const original = readFileSync(file, 'utf8'), out = recover();
    assert.equal(out.save, null); assert.deepEqual(out.stale, save); assert.deepEqual(out.calendar, savedCalendar({ ...save, version: SAVE_VERSION }));
    assert.equal(readFileSync(file, 'utf8'), original);
    const archives = readdirSync(process.env.GRIDLOCK_DATA!).filter((f) => f.includes('.recovery-'));
    assert.equal(archives.length, 1); assert.equal(readFileSync(join(process.env.GRIDLOCK_DATA!, archives[0]), 'utf8'), original);
  });
  for (const kind of ['absent', 'damaged', 'version', 'seed', 'calendar'] as const) test(`compatible backup behind ${kind} primary`, (file) => {
    const backup = fixture(14); put(file + '.bak', backup);
    if (kind === 'damaged') writeFileSync(file, '{bad');
    if (kind === 'version') put(file, { ...fixture(), version: SAVE_VERSION - 1 });
    if (kind === 'seed') put(file, { ...fixture(), seed: RULES.citySeed + 1 });
    if (kind === 'calendar') put(file, { ...fixture(), calendarShift: null });
    assert.deepEqual(recover().save, backup); assert.deepEqual(loadRoom('DATE', RULES.citySeed), backup);
    assert.equal(readFileSync(file + '.bak', 'utf8'), JSON.stringify(backup), 'selection has not rotated away the good backup');
  });
  test('invalid primary calendar can use an older backup for settlement', (file) => {
    put(file, { ...fixture(), gameDay: -1 });
    const backup = { ...fixture(), version: SAVE_VERSION - 1 }; put(file + '.bak', backup);
    assert.deepEqual(recover().stale, backup);
  });
  for (const kind of ['missing', 'record-only', 'both-damaged', 'bad-clock', 'other-universe', 'future-version'] as const) test(`refuse ${kind} without replacing a save`, (file) => {
    if (kind === 'record-only') put(join(process.env.GRIDLOCK_DATA!, 'game-DATE.json'), { host: 'test-host' });
    if (kind === 'both-damaged') { writeFileSync(file, '{primary'); writeFileSync(file + '.bak', '{backup'); }
    if (kind === 'bad-clock') put(file, { ...fixture(), gameMinutes: -1 });
    if (kind === 'other-universe') { put(file, { ...fixture(), universe: 'another-universe' }); put(file + '.bak', fixture()); }
    if (kind === 'future-version') { put(file, { ...fixture(), version: SAVE_VERSION + 1 }); put(file + '.bak', fixture()); }
    const before = existsSync(file) ? readFileSync(file, 'utf8') : undefined;
    assert.throws(recover, RoomRecoveryError);
    if (kind === 'both-damaged') {
      assert.equal(existsSync(file), false); assert.equal(existsSync(file + '.bak'), false);
      const originals = readdirSync(process.env.GRIDLOCK_DATA!).map((f) => readFileSync(join(process.env.GRIDLOCK_DATA!, f), 'utf8'));
      assert.deepEqual(originals.sort(), ['{backup', '{primary']);
    } else if (before !== undefined) assert.equal(readFileSync(file, 'utf8'), before);
    else assert.equal(existsSync(file), false);
  });
  test('disk read errors are not treated as a new world', (file) => {
    mkdirSync(file); assert.throws(recover); assert.equal(existsSync(file), true);
  });
  test('only explicit new worlds may lack a save', () => {
    assert.deepEqual(recoverRoomSave('DATE', RULES.citySeed), { save: null, stale: null });
    assert.throws(recover, /No readable save/);
  });
  test('calendar validation, legacy defaults, custom months and leap day', () => {
    const legacy = { ...fixture(), gameDay: undefined, calendarShift: undefined, settings: undefined };
    assert.deepEqual(savedCalendar(legacy), { gameDay: 0, calendarShift: 0, gameMinutes: 875, daysPerMonth: 7 });
    assert.equal(savedCalendar({ ...legacy, daysPerMonth: 14 })?.daysPerMonth, 14);
    assert.ok(savedCalendar({ ...fixture(), calendarShift: -40 }));
    assert.ok(savedCalendar({ ...fixture(), calendarShift: calendarDayOf(2028, 2, 29, calendarFor(0)) - 37 }));
    for (const change of [{ gameDay: -1 }, { gameDay: 1.5 }, { calendarShift: NaN }, { calendarShift: 1e15 },
      { gameMinutes: Infinity }, { gameMinutes: 1440 }, { settings: { daysPerMonth: 32 } }, { daysPerMonth: -1, settings: undefined }]) {
      assert.equal(savedCalendar({ ...fixture(), ...change }), null, JSON.stringify(change));
    }
  });
  console.log(`PASS ${checks} calendar selection/recovery groups`);
} finally {
  rmSync(root, { recursive: true, force: true });
  if (previous === undefined) delete process.env.GRIDLOCK_DATA; else process.env.GRIDLOCK_DATA = previous;
}
