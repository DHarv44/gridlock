// The store's contract (src/server/db/store.ts), run on the memory store and, when DATABASE_URL is
// set (CI's Postgres service, or a local one), on Postgres in a schema of its own that's dropped
// after: worlds and their two save slots, deleting a game in one go, its goods claimed by one world,
// recorded by that world's save, freed if it's deleted first, each refund paid once; fate and
// start-overs; and on Postgres, two servers' leases, migrations and a database that's down.
// `npx tsx scripts/store.ts` (DATABASE_URL=postgres://... for the Postgres half)
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { RULES, UNIVERSE } from '../src/shared/packs';
import { SAVE_VERSION, parseSave, type RoomSave } from '../src/server/persist';
import { settleForDelete } from '../src/server/deleteGame';
import { holdingsOf } from '../src/server/holdings';
import { MemoryStore } from '../src/server/db/memoryStore';
import { compressParts, saveText } from '../src/server/db/saveBody';
import type { Store } from '../src/server/db/store';
import type { WorldSave } from '../src/server/db/types';
import { accountContract } from './store-accounts';
import { reviewContract, reviewPostgres } from './store-review';

const U = UNIVERSE.id;
const base: RoomSave = { version: SAVE_VERSION, universe: U, seed: RULES.citySeed, gameMinutes: 720, profiles: {}, owners: [] };
const save = (code: string, data: object, extra: Partial<WorldSave> = {}): WorldSave =>
  ({ code, universe: U, version: SAVE_VERSION, body: { json: JSON.stringify({ ...base, ...data }) }, rotate: true, characters: [], handovers: [], ...extra });
const minutes = async (s: Store, code: string, slot: 'current' | 'previous') => {
  const b = (await s.loadSaves(code)).find((x) => x.slot === slot);
  return b ? parseSave(saveText(b.body))?.gameMinutes ?? 'damaged' : undefined;
};

async function contract(s: Store, name: string): Promise<void> {
  const id = randomBytes(3).toString('hex').toUpperCase(), W = (c: string) => `${c}${id}`;
  // Worlds and saves.
  assert.equal(await s.createWorld(W('A'), U, 'host1'), true);
  assert.equal(await s.createWorld(W('A'), U, 'host2'), false, 'a code is taken once');
  assert.equal(await s.codeTaken(W('A')), true);
  assert.equal((await s.world(W('A')))!.host, 'host1');
  assert.equal(await s.world(W('NONE')), null);
  await s.saveWorld(save(W('A'), { gameMinutes: 600 }));
  await s.saveWorld(save(W('A'), { gameMinutes: 700 }));
  assert.deepEqual([await minutes(s, W('A'), 'current'), await minutes(s, W('A'), 'previous')], [700, 600], 'the save before is kept as the previous');
  await s.saveWorld(save(W('A'), { gameMinutes: 800 }, { rotate: false }));
  assert.deepEqual([await minutes(s, W('A'), 'current'), await minutes(s, W('A'), 'previous')], [800, 600], 'a damaged current save is written over, not kept');
  assert.equal((await s.world(W('A')))!.saved, true);
  console.log(`${name}: worlds and their two save slots`);

  // Deleting a game: its goods staged once, claimed by the world joined, paid once, recorded by its save.
  const ann = `ann${id}`, bob = `bob${id}`;
  await s.saveWorld(save(W('OLD'), { owners: [[1, `character:${ann}`, 1500, 'House'], [2, `character:${bob}`, 2300, 'Shop']] }));
  assert.equal(await s.deleteWorld(W('OLD'), 'Old Town', settleForDelete('Old Town')), null);
  assert.equal(await s.deleteWorld(W('OLD'), 'Old Town', settleForDelete('Old Town')), null, 'deleting again does nothing');
  assert.equal((await s.world(W('OLD')))!.deleted! > 0, true);
  assert.deepEqual(await s.loadSaves(W('OLD')), []);
  assert.match((await s.deleteWorld(W('NONE'), 'x', settleForDelete('x')))!, /isn't saved/);
  await s.createWorld(W('NEXT'), U, ann);
  const first = await s.joinPass(ann, U, W('NEXT'));
  assert.equal(first.refund, 1500);
  assert.equal(first.handovers.length, 1);
  assert.match(first.handovers[0].notes.join(), /Old Town/);
  const crashed = await s.joinPass(ann, U, W('NEXT'));
  assert.deepEqual([crashed.refund, crashed.handovers.map((h) => h.id)], [0, [first.handovers[0].id]], 'a crash before the save: handed again, not paid again');
  assert.equal((await s.joinPass(ann, U, W('ELSE'))).handovers.length, 0, 'claimed by one world');
  await s.saveWorld(save(W('NEXT'), {}, { handovers: [first.handovers[0].id] }));
  assert.equal((await s.joinPass(ann, U, W('NEXT'))).handovers.length, 0, 'recorded by its save: never again');
  // Bob's claimed by a world that's deleted before it saves them: freed for the next.
  await s.createWorld(W('LOST'), U, bob);
  assert.equal((await s.joinPass(bob, U, W('LOST'))).refund, 2300);
  await s.saveWorld(save(W('LOST'), {}));
  assert.equal(await s.deleteWorld(W('LOST'), 'Lost Town', settleForDelete('Lost Town')), null);
  const freed = await s.joinPass(bob, U, W('ELSE'));
  assert.deepEqual([freed.handovers.length, freed.refund], [1, 0], 'freed for the next world, the refund already paid');
  console.log(`${name}: deleting a game, its goods claimed, recorded and freed, refunds once`);

  // What each character holds in a game, kept with each save; gone with the game.
  const hold = { ...base, owners: [[1, `character:${ann}`, 1500, 'House'], [2, `character:${bob}`, 2300, 'Shop']] } as RoomSave;
  await s.saveWorld(save(W('H'), hold, { holdings: holdingsOf(hold) }));
  assert.deepEqual(await s.holdings(ann), { [W('H')]: [{ kind: 'property', name: 'House', value: 1500 }] });
  await s.saveWorld(save(W('H'), base, { holdings: holdingsOf(base) }));
  assert.deepEqual(await s.holdings(ann), {}, 'rewritten with each save');
  await s.saveWorld(save(W('H'), hold, { holdings: holdingsOf(hold) }));
  await s.deleteWorld(W('H'), 'Hold Town', settleForDelete('Hold Town'));
  assert.deepEqual([await s.holdings(ann), await s.holdings(bob)], [{}, {}], 'gone with the game');
  console.log(`${name}: what each character holds in each game`);

  // Fate and start-overs.
  assert.deepEqual(await s.fate(`nobody${id}`, U), {});
  await s.setFate(ann, U, { jail: { until: 5, days: 1 } as never, rules: { jailTime: true } });
  assert.deepEqual(await s.fate(ann, U), { jail: { until: 5, days: 1 }, rules: { jailTime: true } });
  assert.deepEqual((await s.joinPass(ann, U, W('NEXT'))).fate.jail, { until: 5, days: 1 });
  await s.markStartedOver(ann, U, 5000);
  await s.markStartedOver(ann, U, 4000);
  assert.equal((await s.joinPass(ann, U, W('NEXT'))).startOverAt, 5000, 'a start-over never moves back');
  assert.deepEqual(await s.startOversIn(W('NEXT')), { [ann]: 5000 }, 'only those who played there');
  assert.deepEqual(await s.startOversIn(W('A')), {});
  assert.deepEqual(await s.aboutGames(ann, [W('NEXT'), W('OLD'), W('A')]), { hosted: [W('NEXT')], gone: [W('OLD')] });
  // Goods from before a start-over are left behind.
  await s.saveWorld(save(W('OLD2'), { owners: [[1, `character:${ann}`, 99, 'Shed']] }));
  await s.deleteWorld(W('OLD2'), 'Shed Town', settleForDelete('Shed Town'));
  await s.markStartedOver(ann, U, Date.now() + 1000);
  assert.equal((await s.joinPass(ann, U, W('NEXT'))).handovers.length, 0);
  console.log(`${name}: fate, start-overs and the games list`);
}

await contract(new MemoryStore(), 'memory');
const mem = new MemoryStore();
await accountContract(mem, 'memory', {
  inject: async (id, garage, gear) => { const r = mem.accounts.rowSync(id)!; r.garage = garage; r.gear = gear; },
  read: async (id) => { const r = mem.accounts.rowSync(id)!; return { garage: r.garage, gear: r.gear as { held?: { i?: string }[] } }; },
});
await reviewContract(mem, 'memory', { hold: async (id) => { mem.held.set(id, 'another server'); }, letGo: async (id) => { mem.held.delete(id); } });

if (process.env.DATABASE_URL) {
  const { Pool } = await import('../src/server/db/pool');
  const { openPostgres } = await import('../src/server/db/pgStore');
  const { migrate } = await import('../src/server/db/migrate');
  const schema = `check_${randomBytes(4).toString('hex')}`;
  const admin = new Pool(process.env.DATABASE_URL);
  await admin.query(`CREATE SCHEMA ${schema}`);
  const url = new URL(process.env.DATABASE_URL);
  url.searchParams.set('options', `-c search_path=${schema}`);
  try {
    const [a, b] = await Promise.all([openPostgres(url.href, { tries: 1 }), openPostgres(url.href, { tries: 1 })]);
    assert.deepEqual(await migrate(a.db), [], 'two servers migrating at once: done once, then nothing to do');
    await contract(a, 'postgres');
    await accountContract(a, 'postgres', {
      inject: async (id, garage, gear) => { await a.db.query('UPDATE characters SET garage = $2, gear = $3 WHERE id = $1', [id, JSON.stringify(garage), JSON.stringify(gear)]); },
      read: async (id) => (await a.db.query('SELECT garage, gear FROM characters WHERE id = $1', [id])).rows[0],
    });
    // Inject a failure after each reset statement, inside the real transaction.
    // A different connection must still see the old character and reset time.
    const { character } = await import('./players');
    const owner = await a.createAccount(), initial = character('Rollback', { cash: 54321 });
    assert.equal(await a.claimCharacter(owner.id, initial), 'claimed');
    const originalTx = a.db.tx;
    for (const failAt of [1, 2, 3]) {
      let writes = 0;
      try {
        a.db.tx = work => originalTx.call(a.db, q => work(async (sql, values) => {
          const result = await q(sql, values);
          if (++writes === failAt) throw Error('interrupted reset');
          return result;
        })) as ReturnType<typeof work>;
        await assert.rejects(a.resetCharacter(initial.id, { ...initial, cash: 0 }, 12345), /interrupted reset/);
      } finally { a.db.tx = originalTx; }
      assert.equal((await b.ownedCharacter(owner.id, initial.id))?.cash, 54321);
      assert.equal((await b.joinPass(initial.id, U, 'TEST')).startOverAt, 0);
    }
    console.log('postgres: an interrupted reset rolls back after every write');
    await reviewContract(a, 'postgres', { hold: async (id) => { assert.equal(await b.holdCharacter(id), true); }, letGo: (id) => b.releaseCharacter(id) });
    await reviewPostgres(a);

    // Two servers: one world each at a time.
    await a.createWorld('LEAS', U, null);
    assert.equal(await a.leaseWorld('LEAS'), true);
    assert.equal(await a.leaseWorld('LEAS'), true, 'its own lease again');
    assert.equal(await b.leaseWorld('LEAS'), false, 'another server waits');
    await assert.rejects(b.saveWorld(save('LEAS', {})), /another server/);
    await a.saveWorld(save('LEAS', { gameMinutes: 1 }));
    assert.match((await b.deleteWorld('LEAS', 'x', settleForDelete('x')))!, /another server/);
    await a.releaseWorld('LEAS');
    assert.equal(await b.leaseWorld('LEAS'), true, 'once it lets go');
    await b.db.query(`UPDATE worlds SET held_until = now() - interval '1 second' WHERE code = 'LEAS'`);
    assert.equal(await a.leaseWorld('LEAS'), true, 'or once its lease runs out (a server that died)');
    // A save's bytes are stored gzipped, out of line.
    const st = (await a.db.query(`SELECT attstorage FROM pg_attribute WHERE attrelid = 'world_saves'::regclass AND attname = 'body'`)).rows[0];
    assert.equal(st.attstorage, 'e');
    // In parts (world, npcs, vehicles), gzipped each, read back as one save.
    const texts = { world: JSON.stringify({ ...base, gameMinutes: 42 }), npcs: '{"census":{"residents":[]}}', vehicles: '{"vehicles":[]}' };
    const z = await compressParts(texts);
    await a.saveWorld(save('LEAS', {}, { body: { parts: z.parts }, raw: z.raw }));
    const parts = (await a.db.query(`SELECT part FROM world_saves WHERE world_code = 'LEAS' AND slot = 'current' ORDER BY part`)).rows.map((r) => r.part);
    assert.deepEqual(parts, ['npcs', 'vehicles', 'world']);
    assert.equal(await minutes(a, 'LEAS', 'current'), 42);
    assert.equal(await minutes(a, 'LEAS', 'previous'), 1, 'the whole save before it kept as the previous');
    console.log('postgres: leases between two servers, saves kept gzipped out of line, in parts');
    await a.close(); await b.close();

    // A database that's down: health says so, and boot gives up only when told to.
    const down = new URL(process.env.DATABASE_URL); down.port = '1';
    const gone = new Pool(down.href);
    await assert.rejects(gone.query('SELECT 1'));
    assert.equal(gone.healthy, false);
    await gone.close();
    await assert.rejects(openPostgres(down.href, { tries: 1 }));
    console.log('postgres: a database that\'s down reads unhealthy, and boot waits for it');
  } finally {
    await admin.query(`DROP SCHEMA ${schema} CASCADE`).catch(() => {});
    await admin.close();
  }
} else console.log('postgres: skipped (no DATABASE_URL)');
console.log('all store checks passed');
process.exit(0);
