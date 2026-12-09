// Headless check of accounts and characters over HTTP (server/accountRoutes.ts, recoveryRoutes.ts,
// docs/ACCOUNTS-DB.md), on the memory store: a silent account with its login and a code shown once;
// characters made, renamed, deleted, only by their own account, never while playing; claiming a
// browser's characters as they are, a name someone has waiting for a new one; getting an account
// back with its code (wrong codes locked out, a new code voiding the old).
// `npx tsx scripts/accounts.ts`
import { createServer } from 'node:http';
import { UNIVERSE } from '../src/shared/packs';
import { accountRoute, importDigest } from '../src/server/accountRoutes';
import { MemoryStore } from '../src/server/db/memoryStore';
import { RECOVERY_TRIES } from '../src/server/db/accountTypes';
import { character } from './players';

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const store = new MemoryStore();
const playing = new Set<string>();
const server = createServer((req, res) => {
  if (!accountRoute(req, res, new URL(req.url ?? '/', 'http://x'), { store, playing: (id) => playing.has(id), universes: new Set([UNIVERSE.id]) })) { res.statusCode = 404; res.end(); }
});
await new Promise<void>((done) => server.listen(0, done));
const base = `http://localhost:${(server.address() as { port: number }).port}`;
type Answer = Record<string, any> & { status: number };
const call = async (path: string, key = '', body?: unknown): Promise<Answer> => {
  const r = await fetch(base + path, { method: body === undefined ? 'GET' : 'POST', headers: { connection: 'close', ...(key ? { 'x-gridlock-key': key } : {}), 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { ...(await r.json().catch(() => ({}))), status: r.status };
};
const make = (key: string, name: string) => call('/api/characters', key, { universe: UNIVERSE.id, name, look: {} });

// 1. Silent accounts.
const a = await call('/api/account', '', {}), b = await call('/api/account', '', {});
check(/^[0-9a-f]{64}$/.test(a.key) && /^GL-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(a.login) && String(a.code).length >= 24, `a new account: a key, a login (${a.login}) and a recovery code`);
check(a.key !== b.key && a.login !== b.login, 'each its own');
check((await call('/api/account', a.key)).login === a.login && (await call('/api/account')).status === 401 && (await call('/api/account', 'f'.repeat(64))).status === 401, 'the key opens it; no key or another doesn\'t');

// 2. Characters: made, named one of a kind, only the account's own.
const ann = await make(a.key, 'Ann');
check(!!ann.character?.id && ann.character.cash > 0, 'Ann is made with starting cash');
check((await make(b.key, 'ANN')).status === 409, 'nobody else can be Ann (whatever the case)');
const list = await call(`/api/characters?universe=${UNIVERSE.id}`, a.key);
check(list.characters?.length === 1 && (await call(`/api/characters?universe=${UNIVERSE.id}`, b.key)).characters?.length === 0, 'each account lists its own');
const id = ann.character.id as string;
check((await call('/api/characters/edit', b.key, { id, name: 'Stolen' })).status === 404 && (await call('/api/characters/delete', b.key, { id })).status === 404, 'another account can\'t rename or delete her');
await store.saveWorld({ code: 'HOLD', universe: UNIVERSE.id, version: 1, body: { json: '{}' }, rotate: false, characters: [], handovers: [], holdings: [{ character: id, kind: 'home', name: 'Home, unit 4', value: 90_000 }] });
const held = await call(`/api/characters/holdings?id=${id}`, a.key);
check(held.games?.HOLD?.[0]?.name === 'Home, unit 4' && (await call(`/api/characters/holdings?id=${id}`, b.key)).status === 404, 'what she holds in each game, to her account only');
const renamed = await call('/api/characters/edit', a.key, { id, name: 'Annie' });
check(renamed.character?.name === 'Annie', 'her account renames her');
check((await make(b.key, 'Ann')).status === 200, 'and her old name is free again');
playing.add(id);
check((await call('/api/characters/delete', a.key, { id })).status === 409, 'not deleted while she\'s in a game');
playing.delete(id);

// 3. Claiming a browser's characters from before accounts, as they are.
const c = await call('/api/account', '', {});
const rich = character('Rich', { cash: 9_000_000, lastPlayed: Date.now() + 86_400_000 });
const clash = character('Ann');
check((await call('/api/characters/claim', c.key, { characters: [rich] })).results[0].result === 'pending', 'unverified wealth is held for review');
process.env.GRIDLOCK_APPROVED_IMPORTS = [rich, clash].map(x => importDigest(c.login, x)).join(',');
check((await call('/api/characters/claim', c.key, { characters: [{ ...rich, cash: 1 }] })).results[0].result === 'pending', 'approval binds the complete record');
const claimed = await call('/api/characters/claim', c.key, { characters: [rich, clash] });
const result = (cid: string) => (claimed.results as { id: string; result: string }[]).find((r) => r.id === cid)?.result;
check(result(rich.id) === 'claimed' && result(clash.id) === 'name', `claimed as it is; a name someone has waits for a new one (${result(clash.id)})`);
const richNow = (await call(`/api/characters?universe=${UNIVERSE.id}`, c.key)).characters?.find((x: { id: string }) => x.id === rich.id);
check(richNow?.cash === 9_000_000 && richNow.lastPlayed <= Date.now(), 'its cash as it was (no cap), and never played later than now');
check((await call('/api/characters/claim', c.key, { characters: [clash], rename: 'Ann Two' })).results?.[0]?.result === 'claimed', 'renamed, it\'s claimed');
check((await call('/api/characters/claim', b.key, { characters: [rich] })).results?.[0]?.result === 'pending', 'another account claiming the same character gets nothing');
process.env.CLAIMS_CLOSED = '1';
check((await call('/api/characters/claim', c.key, { characters: [character('Late')] })).status === 410, 'once claims close, none');
delete process.env.CLAIMS_CLOSED;
delete process.env.GRIDLOCK_APPROVED_IMPORTS;
const attempts = await Promise.all(Array.from({length: 7}, (_, i) => make(c.key, 'Extra' + i)));
check(attempts.filter(r => r.status === 200).length === 3, 'concurrent requests respect the five-character limit');

// 4. Getting an account back.
const back = await call('/api/account/recover', '', { login: a.login, code: a.code });
check(/^[0-9a-f]{64}$/.test(back.key) && back.key !== a.key && (await call(`/api/characters?universe=${UNIVERSE.id}`, back.key)).characters?.[0]?.name === 'Annie', 'login and code: a new key for the same account');
check((await call('/api/account', a.key)).login === a.login, 'the old browser\'s key still works');
check((await call('/api/account/recover', '', { login: a.login, code: a.code })).status === 200, 'the code stays good after a recovery');
check((await call('/api/account/recover', '', { login: 'GL-ZZZZ-ZZZZ', code: a.code })).status === 401, 'not with another login');
const fresh = await call('/api/account/recovery', a.key, {});
check(fresh.login === a.login && fresh.code !== a.code, 'a new code on request');
check((await call('/api/account/recover', '', { login: a.login, code: a.code })).status === 401 && (await call('/api/account/recover', '', { login: a.login, code: fresh.code })).status === 200, 'the old code stops working, the new one works');
for (let i = 0; i < RECOVERY_TRIES; i++) await call('/api/account/recover', '', { login: b.login, code: 'AAAAAA-AAAAAA-AAAAAA-AAAAAA' });
const locked = await call('/api/account/recover', '', { login: b.login, code: b.code });
check(locked.status === 429 && /minute/.test(locked.error), `${RECOVERY_TRIES} wrong codes lock the account for a while, the right one too (${locked.error})`);

await new Promise((done) => server.close(done));
console.log(failures ? `${failures} check(s) failed` : 'all account checks passed');
process.exit(failures ? 1 : 0);
