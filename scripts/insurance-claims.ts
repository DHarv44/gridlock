// All insurance entitlements survive destruction, browser persistence, claims and full garages.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CarCover, CharacterProgress } from '../src/shared/packs/characters';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-insurance-claims-'));
process.env.GRIDLOCK_DATA = dir;
const { CoverApp } = await import('../src/client/hud/phoneCover');
const { Room } = await import('../src/server/room');
const { RULES, UNIVERSE, VEHICLES } = await import('../src/shared/packs');
const { MAX_GARAGE_CARS, excessOf } = await import('../src/shared/cover');
const { carDestroyed, coverOp, tickInsurance, loadCover } = await import('../src/server/game/systems/insurance');
const { spawnVehicle } = await import('../src/server/game/factory');
const { sanitizeCharacter, progressOf } = await import('../src/server/characters');
const { saveProgress, loadCharacters } = await import('../src/client/lobby/characterStore');
const room = new Room('INSR', RULES.citySeed); room.stop();
try {
  const vi = VEHICLES.findIndex((v) => !!v.price && v.movement === 'wheels');
  assert.ok(vi >= 0 && RULES.insurer);
  const character = sanitizeCharacter({ id: 'insurance', name: 'Insurance', universe: UNIVERSE.id,
    cash: 1000000, garage: [vi], cover: { insured: [vi], claims: Array.from({ length: 20 }, () => [vi, 100, 0]) } })!;
  const pl = room.join(character.name, { send() {}, close() {} }, character); room.stop();
  assert.ok(typeof pl !== 'string');
  const w = room.world, owned = spawnVehicle(w, vi, 1, 1, 0, -1, { owner: 'player:' + pl.ownerKey });
  carDestroyed(w, owned);
  assert.equal(pl.garage.length, 0); assert.equal(pl.cover.claims.length, 21);
  assert.equal(pl.cover.claims[20][1], excessOf(vi));
  console.log('PASS destroying another insured car records claim 21 instead of dropping the entitlement');

  const storage = new Map<string, string>([['gridlock.characters.v3', JSON.stringify([character])]]);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: (k: string) => storage.get(k) ?? null, setItem: (k: string, v: string) => storage.set(k, v),
  } });
  const progress: CharacterProgress = progressOf(pl);
  saveProgress(character.id, progress);
  const reloaded = sanitizeCharacter(loadCharacters()[0])!;
  assert.equal(reloaded.cover!.claims.length, 21, 'server -> browser -> validated hello retains all claims');
  pl.cover = loadCover(reloaded.cover, reloaded.garage);
  assert.equal(pl.cover.claims.length, 21);
  const money = pl.cash;
  coverOp(w, pl, 'claim', 20);
  assert.equal(pl.cash, money - excessOf(vi));
  assert.ok(pl.cover.claims[20][2] > 0);
  coverOp(w, pl, 'claim', 20);
  assert.equal(pl.cash, money - excessOf(vi), 'repeating a claim does not charge twice');
  pl.cover.claims[20][2] = 1;
  tickInsurance(w);
  assert.equal(pl.garage.length, 1); assert.equal(pl.cover.claims.length, 20);
  tickInsurance(w);
  assert.equal(pl.garage.length, 1, 'the ready claim is redeemed only once');
  console.log('PASS browser round trip, excess payment and exactly-once replacement for an overflow claim');

  // More than a garageful of paid, ready claims stay recoverable across reloads.
  pl.garage = []; pl.cover.insured = [];
  pl.cover.claims = Array.from({ length: MAX_GARAGE_CARS + 5 }, () => [vi, 0, 1]);
  tickInsurance(w);
  assert.equal(pl.garage.length, MAX_GARAGE_CARS);
  assert.equal(pl.cover.claims.length, 5);
  saveProgress(character.id, progressOf(pl));
  const full = sanitizeCharacter(loadCharacters()[0])!;
  assert.equal(full.garage.length + full.cover!.claims.length, MAX_GARAGE_CARS + 5);
  pl.garage = full.garage; pl.cover = full.cover!;
  tickInsurance(w);
  assert.equal(pl.cover.claims.length, 5, 'full garages leave ready claims untouched');
  const app = new CoverApp(() => assert.fail('a paid waiting claim cannot be bought again'), () => pl.garage, () => pl.cover);
  const row = (app as unknown as { rows(): { tag: string; act?: () => void }[] }).rows()[0];
  assert.match(row.tag, /Garage full/); assert.equal(row.act, undefined);
  pl.garage.pop(); pl.cover.insured.pop(); // a slot has become available
  const cash = pl.cash;
  tickInsurance(w);
  assert.equal(pl.garage.length, MAX_GARAGE_CARS);
  assert.equal(pl.cover.claims.length, 4);
  assert.equal(pl.cash, cash, 'a previously paid waiting claim is not charged again');
  console.log('PASS full-garage overflow stays as paid ready claims until capacity is available');

  assert.deepEqual(loadCover({ insured: {} as never, claims: {} as never }, []), { insured: [], claims: [] });
  const malformed = [null, [], ['constructor', 0, 0], ['0', 0, 0], [-1, 0, 0], [1.5, 0, 0],
    [VEHICLES.length, 0, 0], [vi, NaN, 0], [vi, 0, Infinity], [vi, 0, 0, 0], [vi, -100, -1]];
  const cleaned = loadCover({ insured: [], claims: malformed } as unknown as CarCover, []);
  assert.deepEqual(cleaned.claims, [[vi, 0, 0]]);
  assert.equal(loadCover({ insured: [], claims: Array.from({ length: 100 }, () => [vi, 0, 0]) }, []).claims.length, 100);
  console.log('PASS malformed cover validation and preservation of large legitimate claim lists');
} finally { room.stop(); rmSync(dir, { recursive: true, force: true }); }
