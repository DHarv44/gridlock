// Purchased nested contents and full bail survive reset/deletion, including retry/receipt paths.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SavedThing, SavedPlaced } from '../src/shared/packs';
import type { RoomSave } from '../src/server/persist';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-settlement-'));
process.env.GRIDLOCK_DATA = dir;
const { ITEMS, WEAPONS, RULES, UNIVERSE, VEHICLES, weaponIndex } = await import('../src/shared/packs');
const { settle } = await import('../src/server/reset');
const { loadGrid, saveGrid } = await import('../src/server/game/items/gearSave');
const { saveRoom, loadRoom, SAVE_VERSION, readGameRecord } = await import('../src/server/persist');
const { deleteSaved } = await import('../src/server/deleteGame');
const { transfersFor } = await import('../src/server/handovers');
const { trunkKey } = await import('../src/server/game/items/trunks');
const { Room } = await import('../src/server/room');
const { sanitizeCharacter } = await import('../src/server/characters');
const owner = 'character:settlement', pistol = WEAPONS[weaponIndex('pistol')].id;
const bag = ITEMS.find((i) => i.container?.wear === 'backpack')!.id;
const gun: SavedThing = { g: pistol, b: 1, ammo: 20, clip: 10, p: ['red_dot'] };
const rows = (t: SavedThing): SavedPlaced[] => [[0, 0, 0, t]];
const packed = (t: SavedThing, bought = false): SavedThing => ({ i: bag, ...(bought ? { b: 1 as const } : {}), in: [rows(t)] });
const profile = { cash: 0, bank: 100, garage: [], owned: [], felonies: {}, deaths: 0, notes: ['Existing note'] };
const base: RoomSave = { version: SAVE_VERSION, universe: UNIVERSE.id, seed: RULES.citySeed,
  gameMinutes: 720, owners: [], profiles: { [owner]: profile } };
const restored = (s: ReturnType<typeof settle>) => s.stashes.flatMap(([, r]) => r.map((row) => row[3]));
const allThings = (t: SavedThing): SavedThing[] => [t, ...(t.in ?? []).flatMap((r) => r.flatMap((p) => allThings(p[3])))];
try {
  // Validate the fixture survived the real saved-gear loader before testing settlement.
  const checked = saveGrid(loadGrid(rows(packed(gun)), RULES.stashGrid));
  assert.equal(checked[0][3].in?.[0][0][3].g, pistol);
  const stashSave = { ...base, stashes: [[owner + '|p0', checked]] as RoomSave['stashes'] };
  const loose = restored(settle(stashSave));
  assert.equal(loose.length, 1);
  assert.deepEqual(loose[0], gun, 'bought gun, ammo and sight survive their found backpack');
  const nestedSave = { ...base, stashes: [[owner + '|p0', rows(packed(packed(gun)))]] as RoomSave['stashes'] };
  assert.equal(saveGrid(loadGrid(nestedSave.stashes![0][1], RULES.stashGrid))[0][3].in?.[0][0][3].in?.[0][0][3].g, pistol);
  assert.deepEqual(restored(settle(nestedSave)), [gun], 'ownership search recurses through nested found containers');
  const paid = restored(settle({ ...base, stashes: [[owner + '|p0', rows(packed(gun, true))]] }));
  assert.equal(paid.length, 1);
  assert.equal(paid.flatMap(allThings).filter((t) => t.g === pistol).length, 1, 'a kept container does not duplicate its contents');
  const foundGun: SavedThing = { g: pistol, ammo: 20, clip: 10 };
  assert.equal(restored(settle({ ...base, stashes: [[owner + '|p0', rows(packed(foundGun))]] })).length, 0);
  const deposit = restored(settle({ ...base, stashes: [[owner + '|deposit|6x6', rows(packed(foundGun))]] }));
  assert.equal(deposit[0].i, bag, 'existing deposits retain even found goods as before');
  const vin = 'settlement-car';
  const vehicles = [{ vin, model: VEHICLES.find((v) => !!v.price)!.id, owner: 'player:' + owner,
    color: 0, hp: 100, angle: 0, at: { x: 1, y: 1 }, parked: { x: 1, y: 1 }, taken: false, reported: false, disguised: false }];
  assert.deepEqual(restored(settle({ ...base, vehicles, stashes: [[trunkKey(vin, [6, 6]), checked]] })), [gun]);
  console.log('PASS nested purchases, intact purchased bags, found-item policy, deposits and owned trunks');

  const save: RoomSave = { ...stashSave, bails: [[owner, 25000, Date.now() + 3600000, 'Future'], [owner, 7000, 1, 'Overdue']],
    deals: { asks: [], offers: [{ id: 1, key: 'home:1', from: owner, amount: 1234, until: 999999 }], due: [], next: 2 } };
  const before = structuredClone(save), expected = 25000 + 7000 + 1234;
  assert.equal(settle(save).profiles[owner].refund, expected);
  assert.deepEqual(save, before, 'preparing settlement never mutates the original save');
  assert.equal(settle(save).profiles[owner].refund, expected, 'retrying preparation does not add refunds twice');
  saveRoom('BAIL', save);
  assert.equal(deleteSaved('BAIL', 'Old Town'), null);
  const token = readGameRecord('BAIL')!.settlement;
  assert.equal(deleteSaved('BAIL', 'Old Town'), null);
  assert.equal(readGameRecord('BAIL')!.settlement, token, 'retry retains the original settlement token');
  const wallet = new Set<string>();
  const first = transfersFor('settlement', 'NEXT', 0, wallet);
  assert.equal(first.reduce((sum, t) => sum + t.refund, 0), expected);
  assert.equal(first.flatMap((t) => t.parcel.stashes).flatMap(([, r]) => r).length, 1);
  const confirmed = transfersFor('settlement', 'NEXT', 0, wallet);
  assert.equal(confirmed.reduce((sum, t) => sum + t.refund, 0), 0, 'browser acknowledgement retires the refund');
  assert.equal(transfersFor('settlement', 'ELSE', 0, new Set()).reduce((sum, t) => sum + t.refund, 0), 0);
  console.log('PASS full-bail + offer refunds: deletion retry, browser receipt and another-room acknowledgement');

  // The world-version reset uses the same settlement, without handing the bail back a second time.
  saveRoom('RSET', { ...save, version: SAVE_VERSION - 1 as never });
  const room = new Room('RSET', RULES.citySeed); room.stop();
  try {
    const c = sanitizeCharacter({ id: 'settlement', name: 'Settlement', universe: UNIVERSE.id, bank: 100 })!;
    const pl = room.join(c.name, { send() {}, close() {} }, c); room.stop();
    assert.ok(typeof pl !== 'string');
    assert.equal(pl.bank, 100 + expected);
    room.persist();
    assert.deepEqual(loadRoom('RSET')!.bails, [], 'settled bail cannot be paid again by the new world');
    room.leave(pl);
    const again = room.join(c.name, { send() {}, close() {} }, { ...c, bank: pl.bank }); room.stop();
    assert.ok(typeof again !== 'string');
    assert.equal(again.bank, 100 + expected);
  } finally { room.stop(); }
  console.log('PASS real world-version reset and rejoin preserve bail exactly once');
} finally { rmSync(dir, { recursive: true, force: true }); }
