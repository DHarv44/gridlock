// The store's accounts and characters (src/server/db/accountTypes.ts), for scripts/store.ts: keys,
// logins and recovery codes (wrong tries lock the account), characters made, claimed and renamed
// with names unique per universe ignoring case, deleting freeing a name, a world save writing the
// characters it carries, and garages kept by model id with unknown cars and things carried through.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { DEFAULT_LOOK, ITEMS, RULES, UNIVERSE, VEHICLES, type CharacterSave } from '../src/shared/packs';
import { NAME_TAKEN, RECOVERY_TRIES } from '../src/server/db/accountTypes';
import type { GarageDoc } from '../src/server/db/characterDoc';
import { hashRecovery, newRecoveryCode, recoveryMatches } from '../src/server/db/keys';
import type { Store } from '../src/server/db/store';
import { SAVE_VERSION } from '../src/server/persist';

const U = UNIVERSE.id;
/** A character's garage and gear documents written as they are (as an older game left them), and
 *  read back as kept. */
export interface Raw {
  inject(id: string, garage: GarageDoc, gear: object): Promise<void>;
  read(id: string): Promise<{ garage?: GarageDoc; gear?: { held?: { i?: string }[] } }>;
}

const fresh = (name: string, over: Partial<CharacterSave> = {}): CharacterSave => ({
  id: randomBytes(8).toString('hex'), universe: U, name, look: DEFAULT_LOOK, created: 1, lastPlayed: 1,
  cash: RULES.startCash, bank: 0, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {}, ...over });

export async function accountContract(s: Store, name: string, raw: Raw): Promise<void> {
  const tag = randomBytes(2).toString('hex');
  // Accounts, keys and recovery.
  const a = await s.createAccount(), b = await s.createAccount();
  assert.match(a.login, /^GL-[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.notEqual(a.login, b.login);
  assert.deepEqual(await s.accountFor(a.key), { id: a.id, login: a.login, recovery: false });
  assert.equal(await s.accountFor(randomBytes(32).toString('hex')), null, 'an unknown key opens nothing');
  const code = newRecoveryCode();
  await s.setRecovery(a.id, await hashRecovery(code));
  assert.equal((await s.accountFor(a.key))!.recovery, true);
  const rec = (await s.recoveryOf(a.login))!;
  assert.equal(rec.account, a.id);
  assert.ok(await recoveryMatches(code.toLowerCase(), rec.hash), 'a code matches however it\'s typed');
  assert.ok(!await recoveryMatches(newRecoveryCode(), rec.hash));
  assert.equal(await s.recoveryTried(a.id, true, 'stale'), null, 'a rotated code cannot issue a new key');
  const key2 = (await s.recoveryTried(a.id, true, rec.hash))!;
  assert.equal((await s.accountFor(key2))!.id, a.id, 'a recovery gives this browser a key');
  assert.equal((await s.accountFor(a.key))!.id, a.id, 'and the old key still works');
  for (let i = 0; i < RECOVERY_TRIES - 1; i++) assert.equal(await s.recoveryTried(b.id, false, null), null);
  assert.equal((await s.recoveryOf(b.login))!.lockedUntil, 0, 'not locked before the last try');
  await s.recoveryTried(b.id, false, null);
  assert.ok((await s.recoveryOf(b.login))!.lockedUntil > Date.now(), `${RECOVERY_TRIES} wrong codes lock it`);
  assert.equal(await s.recoveryOf('GL-NONE-XXXX'), null);
  console.log(`${name}: accounts, keys and recovery codes`);

  // Characters: unique names (ignoring case), claims, edits, deleting.
  const ann = await s.createCharacter(a.id, fresh(`Ann${tag}`));
  if (typeof ann === 'string') throw Error(ann);
  assert.equal(await s.createCharacter(b.id, fresh(`ANN${tag}`)), NAME_TAKEN, 'a name is had once, ignoring case');
  assert.equal(await s.claimCharacter(b.id, fresh(`ann${tag}`)), 'name', 'a claim under a name someone has waits for a new one');
  assert.equal(await s.claimCharacter(b.id, { ...ann, cash: 5 }), 'taken', 'another account\'s character can\'t be claimed');
  assert.equal(await s.claimCharacter(a.id, ann), 'mine');
  const old = fresh(`Old${tag}`, { cash: 123_456, bank: 7, xp: 40 });
  assert.equal(await s.claimCharacter(b.id, old), 'claimed');
  const got = (await s.ownedCharacter(b.id, old.id))!;
  assert.deepEqual([got.cash, got.bank, got.xp, got.name], [123_456, 7, 40, `Old${tag}`], 'claimed as it was (no cap)');
  assert.equal(await s.ownedCharacter(a.id, old.id), null, 'only its own account sees it');
  assert.deepEqual((await s.characters(b.id, U)).map((c) => c.id), [old.id]);
  assert.equal(await s.editCharacter(b.id, old.id, { name: `ann${tag}` }), NAME_TAKEN);
  assert.equal(await s.editCharacter(a.id, old.id, { name: `Zed${tag}` }), 'That character is no longer available.', 'only its account edits it');
  assert.equal(await s.editCharacter(a.id, ann.id, { name: `ANN${tag}` }), null, 'its own name in another case');
  assert.equal(await s.deleteCharacter(b.id, ann.id), false, 'only its account deletes it');
  assert.equal(await s.deleteCharacter(a.id, ann.id), true);
  assert.equal(await s.ownedCharacter(a.id, ann.id), null);
  assert.equal(typeof await s.createCharacter(b.id, fresh(`ann${tag}`)), 'object', 'deleting frees the name');
  const gone = fresh(`Gone${tag}`);
  await s.claimCharacter(a.id, gone);
  await s.setFate(gone.id, U, { gone: { at: Date.now() } });
  assert.equal(await s.ownedCharacter(a.id, gone.id), null, 'checked out: done for good');
  assert.equal(typeof await s.createCharacter(b.id, fresh(`GONE${tag}`)), 'object', 'and its name free');
  const dead = fresh(`Dead${tag}`);
  await s.claimCharacter(a.id, dead);
  await s.setFate(dead.id, U, { dead: { at: 1, cause: 'x', days: 1 } } as never);
  assert.ok((await s.ownedCharacter(a.id, dead.id))?.fate?.dead, 'dead under One Life: still theirs, with their fate');
  assert.equal(await s.createCharacter(b.id, fresh(`dead${tag}`)), NAME_TAKEN, 'keeping their name until deleted');
  console.log(`${name}: characters' names, claims, edits and deleting`);

  // A world save writes the characters it carries; cars by model id; unknown ones carried through.
  const car = 0, other = 1;
  const pat = fresh(`Pat${tag}`);
  await s.claimCharacter(a.id, pat);
  const world = `PT${tag}`.toUpperCase();
  const progress = { cash: 999, bank: 50, garage: [car, other, car], felonies: {}, deaths: 1, respect: {},
    cover: { insured: [car, other], claims: [[other, 300, 0]] as [number, number, number][] },
    gear: { pockets: [[[0, 0, 0, { i: ITEMS[0].id, n: 2 }]]] } as CharacterSave['gear'] };
  await s.saveWorld({ code: world, universe: U, version: SAVE_VERSION, body: { json: '{}' }, rotate: true, handovers: [],
    characters: [{ id: pat.id, universe: U, progress, played: 600 }] });
  let p = (await s.ownedCharacter(a.id, pat.id))!;
  assert.deepEqual([p.cash, p.bank, p.deaths, p.played, p.days], [999, 50, 1, 600, 1], 'the world save wrote them');
  assert.deepEqual(p.garage, [car, other, car]);
  assert.deepEqual(p.cover, progress.cover, 'insurance by car, kept as the game had it');
  // An older game's car (a model since removed) and a thing nobody sells now, in the documents.
  await raw.inject(pat.id, { cars: [VEHICLES[car].id, 'retired_model'], insured: ['retired_model'], claims: [['retired_model', 100, 0]], mods: [] },
    { gear: { pockets: [[[0, 0, 0, { i: ITEMS[0].id }], [1, 0, 0, { i: 'retired_item', b: 1 }]]] } });
  p = (await s.ownedCharacter(a.id, pat.id))!;
  assert.deepEqual(p.garage, [car], 'the game only sees cars it knows');
  await s.writeCharacter({ id: pat.id, universe: U, progress: { ...progress, garage: [car, car], cover: { insured: [car], claims: [] } } });
  const after = (await s.ownedCharacter(a.id, pat.id))!;
  assert.deepEqual(after.garage, [car, car]);
  const kept = await raw.read(pat.id);
  assert.deepEqual(kept.garage?.held?.cars, ['retired_model'], 'a car of a model the game dropped is kept aside, not lost');
  assert.ok(kept.garage?.held?.claims.some((c) => c[0] === 'retired_model'), 'with its claim');
  assert.ok(kept.gear?.held?.some((t) => t.i === 'retired_item'), 'a thing the game dropped is kept aside, not lost');
  await s.writeCharacter({ id: pat.id, universe: U, progress });
  assert.equal((await raw.read(pat.id)).gear?.held?.length, 1, 'and kept once, however many saves later');
  await s.resetCharacter(pat.id, fresh(pat.name, { id: pat.id }), 12345);
  assert.equal((await s.joinPass(pat.id, U, world)).startOverAt, 12345);
  assert.equal((await s.ownedCharacter(a.id, pat.id))!.cash, RULES.startCash);
  const mixed = await s.createAccount();
  await Promise.all(Array.from({ length: 8 }, (_, i) => {
    const c = fresh(`Mixed${tag}${i}`);
    return i % 2 ? s.claimCharacter(mixed.id, c) : s.createCharacter(mixed.id, c);
  }));
  assert.equal((await s.characters(mixed.id, U)).length, 5);
  console.log(`${name}: world saves write characters; garages by model id; unknown ids carried`);
}
