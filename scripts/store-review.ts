// The database review's fixes (2026-12-09), for scripts/store.ts, on the memory store and Postgres:
// a deleted game's refund is in the character's bank as soon as a join pays it; a server that
// doesn't hold a character can't write its progress, and start-over, edit and delete wait while
// another server holds it; one save writes several characters, the latest write of each winning;
// the code picker gives up instead of looping forever. On Postgres too: codes of games never
// saved go back to the pool (their handovers let go), and when a key was last used is kept to the hour.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { DEFAULT_LOOK, RULES, UNIVERSE, type CharacterProgress, type CharacterSave } from '../src/shared/packs';
import { settleForDelete } from '../src/server/deleteGame';
import { whileHeld } from '../src/server/lobbyJoin';
import type { PgStore } from '../src/server/db/pgStore';
import type { Store } from '../src/server/db/store';
import type { WorldSave } from '../src/server/db/types';
import { SAVE_VERSION } from '../src/server/persist';
import { newCode } from '../src/server/worldOpening';

const U = UNIVERSE.id;
/** Another server holding the character (a deploy's old one), and letting go. */
export interface Elsewhere { hold(id: string): Promise<void>; letGo(id: string): Promise<void> }

const save = (code: string, owners: unknown[], extra: Partial<WorldSave> = {}): WorldSave => ({
  code, universe: U, version: SAVE_VERSION, rotate: true, characters: [], handovers: [],
  body: { json: JSON.stringify({ version: SAVE_VERSION, universe: U, seed: RULES.citySeed, gameMinutes: 720, profiles: {}, owners }) }, ...extra });
const fresh = (name: string): CharacterSave => ({
  id: randomBytes(8).toString('hex'), universe: U, name, look: DEFAULT_LOOK, created: 1, lastPlayed: 1,
  cash: RULES.startCash, bank: 0, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {} });
const progress = (c: CharacterSave, cash: number): CharacterProgress => ({ ...c, cash } as CharacterProgress);

export async function reviewContract(s: Store, name: string, elsewhere: Elsewhere): Promise<void> {
  const tag = randomBytes(3).toString('hex').toUpperCase(), W = (c: string) => `${c}${tag}`;
  const acct = await s.createAccount();
  const make = async (n: string) => (await s.createCharacter(acct.id, fresh(`${n}${tag}`))) as CharacterSave;
  const cara = await make('Cara'), dev = await make('Dev');
  const bank = async (c: CharacterSave) => (await s.ownedCharacter(acct.id, c.id))!.bank;
  const cash = async (c: CharacterSave) => (await s.ownedCharacter(acct.id, c.id))!.cash;

  // 1. A deleted game's refund: in the bank as the join pays it, before any save (a crash keeps it).
  await s.saveWorld(save(W('RFD'), [[1, `character:${cara.id}`, 1500, 'House']]));
  assert.equal(await s.deleteWorld(W('RFD'), 'Refund Town', settleForDelete('Refund Town')), null);
  await s.createWorld(W('RFN'), U, cara.id);
  assert.equal((await s.joinPass(cara.id, U, W('RFN'))).refund, 1500);
  assert.equal(await bank(cara), 1500, 'the refund is in the bank as it is paid');
  assert.equal((await s.joinPass(cara.id, U, W('RFN'))).refund, 0, 'a crash before the save: not paid again');
  assert.equal(await bank(cara), 1500, 'and kept');
  console.log(`${name}: a deleted game's refund is kept from the join on`);

  // 2. The character lease: another server's writes, and changes made while it holds them.
  await elsewhere.hold(dev.id);
  await s.writeCharacter({ id: dev.id, universe: U, progress: progress(dev, 777), at: Date.now() });
  await s.saveWorld(save(W('LSE'), [], { characters: [{ id: dev.id, universe: U, progress: progress(dev, 888), at: Date.now() }] }));
  assert.equal(await cash(dev), dev.cash, 'a server that does not hold the character writes nothing');
  let changed = false;
  assert.deepEqual(await whileHeld(s, dev.id, () => false, async () => { changed = true; }), { busy: true }, 'start-over, edit, delete wait');
  assert.equal(changed, false);
  await elsewhere.letGo(dev.id);
  assert.deepEqual(await whileHeld(s, dev.id, () => false, async () => 'done'), { done: 'done' });
  assert.equal(await s.holdCharacter(dev.id), true, 'and let go after');
  await s.releaseCharacter(dev.id);
  assert.deepEqual(await whileHeld(s, dev.id, (id) => id === dev.id, async () => 'no'), { busy: true }, 'or in a game here');
  console.log(`${name}: the character lease guards progress writes, start-over, edit and delete`);

  // 5. One save, several characters, the latest write of each.
  const t = Date.now(), look = (await s.ownedCharacter(acct.id, cara.id))!.look;
  await s.saveWorld(save(W('LSE'), [], { characters: [
    { id: dev.id, universe: U, progress: progress(dev, 101), at: t },
    { id: cara.id, universe: U, progress: progress({ ...cara, bank: 1500 }, 202), at: t },
    { id: dev.id, universe: U, progress: progress(dev, 303), at: t + 1 },
  ] }));
  assert.deepEqual([await cash(dev), await cash(cara), await bank(cara)], [303, 202, 1500]);
  assert.deepEqual((await s.ownedCharacter(acct.id, cara.id))!.look, look, 'what didn\'t change is kept');
  await s.saveWorld(save(W('LSE'), [], { characters: [{ id: dev.id, universe: U, progress: progress(dev, 1), at: t - 5000 }] }));
  assert.equal(await cash(dev), 303, 'an older write is skipped');
  console.log(`${name}: a save writes its characters together`);

  // 3. The code picker gives up rather than looping forever.
  const full = { codeTaken: async () => true } as unknown as Store;
  assert.equal(await newCode(full, () => false), null);
  assert.match((await newCode(s, () => false))!, /^[A-Z]{4}$/);
  console.log(`${name}: the code picker is bounded`);
}

/** Postgres only: codes of never-saved games freed, and a key's last use kept to the hour. */
export async function reviewPostgres(a: PgStore): Promise<void> {
  const { freeUnsaved } = await import('../src/server/db/pgWorlds');
  const tag = randomBytes(2).toString('hex').toUpperCase().replace(/\d/g, 'Q');
  const [old, recent, kept] = [`O${tag}`, `R${tag}`, `K${tag}`];
  const acct = await a.createAccount();
  const eve = (await a.createCharacter(acct.id, fresh(`Eve${tag}`))) as CharacterSave;
  await a.saveWorld(save(`D${tag}`, [[1, `character:${eve.id}`, 50, 'Hut']]));
  await a.deleteWorld(`D${tag}`, 'Hut Town', settleForDelete('Hut Town'));
  for (const c of [old, recent, kept]) await a.createWorld(c, U, eve.id);
  assert.equal((await a.joinPass(eve.id, U, old)).handovers.length, 1, 'the never-saved game took in her goods');
  await a.saveWorld(save(kept, []));
  await a.db.query(`UPDATE worlds SET created_at = now() - interval '2 days' WHERE code = ANY($1)`, [[old, kept]]);
  assert.equal(await freeUnsaved(a.db), 1);
  assert.deepEqual([await a.codeTaken(old), await a.codeTaken(recent), await a.codeTaken(kept)], [false, true, true], 'only an old, never-saved game');
  const next = await a.joinPass(eve.id, U, recent);
  assert.deepEqual([next.handovers.length, next.refund], [1, 0], 'its goods go to her next game, the refund already paid');
  console.log('postgres: codes of games never saved are freed, their goods let go');

  const used = async () => (await a.db.query(`SELECT last_used_at FROM account_keys WHERE account_id = $1`, [acct.id])).rows[0].last_used_at as Date;
  await a.accountFor(acct.key);
  const first = await used();
  assert.ok(await a.accountFor(acct.key));
  assert.equal((await used()).getTime(), first.getTime(), 'not written again within the hour');
  await a.db.query(`UPDATE account_keys SET last_used_at = now() - interval '2 hours' WHERE account_id = $1`, [acct.id]);
  await a.accountFor(acct.key);
  assert.ok(Date.now() - (await used()).getTime() < 60_000, 'written once it is an hour old');
  console.log('postgres: when a key was last used is kept to the hour');
}
