// Save selection and validation over the store's two slots (current and previous): no live server, no
// need to construct a city.
import assert from 'node:assert/strict';
import { calendarDayOf, calendarFor } from '../src/shared/calendar';
import { RULES } from '../src/shared/packs';
import { SAVE_VERSION } from '../src/server/persist';
import { recoverRoomSave, RoomRecoveryError } from '../src/server/roomRecovery';
import { savedCalendar } from '../src/server/savedCalendar';
import type { SaveSlot } from '../src/server/db/types';
import { fixture } from './calendar-fixtures';

let checks = 0;
function test(name: string, check: () => void): void { ++checks; check(); console.log('PASS ' + name); }
/** Slots as the store hands them over: text (or anything else, for a damaged one). */
const slots = (current?: unknown, previous?: unknown): SaveSlot[] => [
  ...(current !== undefined ? [{ slot: 'current' as const, body: { json: typeof current === 'string' ? current : JSON.stringify(current) } }] : []),
  ...(previous !== undefined ? [{ slot: 'previous' as const, body: { json: typeof previous === 'string' ? previous : JSON.stringify(previous) } }] : []),
];
const recover = (s: SaveSlot[]) => recoverRoomSave('DATE', RULES.citySeed, s, true);

test('compatible current wins over a damaged previous, and keeps it as the previous', () => {
  const save = fixture(), out = recover(slots(save, '{bad'));
  assert.deepEqual(out.save, save); assert.equal(out.rotate, true);
});
for (const kind of ['version', 'seed'] as const) test(`${kind} reset retains calendar`, () => {
  const save = { ...fixture(14), ...(kind === 'version' ? { version: 19 /* last incompatible layout */ } : { seed: RULES.citySeed + 1 }) };
  const out = recover(slots(save));
  assert.equal(out.save, null); assert.deepEqual(out.stale, save); assert.deepEqual(out.calendar, savedCalendar({ ...save, version: SAVE_VERSION }));
  assert.equal(out.rotate, true, 'the old world is kept as the previous save');
});
for (const kind of ['absent', 'damaged', 'version', 'seed', 'calendar'] as const) test(`compatible previous behind ${kind} current`, () => {
  const backup = fixture(14);
  const current = kind === 'absent' ? undefined : kind === 'damaged' ? '{bad'
    : kind === 'version' ? { ...fixture(), version: 19 /* last incompatible layout */ }
    : kind === 'seed' ? { ...fixture(), seed: RULES.citySeed + 1 } : { ...fixture(), calendarShift: null };
  const out = recover(current === undefined ? [{ slot: 'previous', body: { json: JSON.stringify(backup) } }] : slots(current, backup));
  assert.deepEqual(out.save, backup);
  assert.equal(out.rotate, kind === 'version' || kind === 'seed' || kind === 'calendar',
    'a damaged or missing current save is written over, never kept in place of the good previous one');
  assert.match(out.notice ?? '', /backup/);
});
test('invalid current calendar can use an older previous save for settlement', () => {
  const backup = { ...fixture(), version: 19 /* last incompatible layout */ };
  assert.deepEqual(recover(slots({ ...fixture(), gameDay: -1 }, backup)).stale, backup);
});
for (const kind of ['missing', 'both-damaged', 'bad-clock', 'other-universe', 'future-version'] as const) test(`refuse ${kind}`, () => {
  const s = kind === 'missing' ? [] : kind === 'both-damaged' ? slots('{primary', '{backup')
    : kind === 'bad-clock' ? slots({ ...fixture(), gameMinutes: -1 })
    : kind === 'other-universe' ? slots({ ...fixture(), universe: 'another-universe' }, fixture())
    : slots({ ...fixture(), version: SAVE_VERSION + 1 }, fixture());
  assert.throws(() => recover(s), RoomRecoveryError);
});
test('only explicit new worlds may lack a save', () => {
  assert.deepEqual(recoverRoomSave('DATE', RULES.citySeed, []), { save: null, stale: null, rotate: true });
  assert.throws(() => recover([]), /No readable save/);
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
