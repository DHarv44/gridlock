// The account and its characters over HTTP (docs/ACCOUNTS-DB.md): a browser's account is made the
// first time it asks (POST /api/account), and every other call carries its key (http.ts). Characters
// live here; the browser keeps a copy to show them quickly. Claiming brings a browser's characters
// from before accounts into its account, as they were.
import { createHash, randomBytes } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { cleanLook, cleanName, cleanVoice, MAX_CHARACTERS, RULES, type CharacterSave } from '../shared/packs';
import { cleanRules, hasRules } from '../shared/hardcore';
import { nameChange, sanitizeCharacter } from './characters';
import type { CharacterEdit, Claim } from './db/accountTypes';
import type { Store } from './db/store';
import { accountOf, answer, guarded, readJson } from './http';
import { whileHeld } from './lobbyJoin';
import { freshRecovery, recoveryRoute } from './recoveryRoutes';

const BAD_NAME = 'Names need 2–16 letters or digits.';
/** New accounts a peer may make in ten minutes (a page reload makes none: the key's kept). */
const ACCOUNTS_PER_PEER = 10;
import { peerWindow } from './peerWindow';
const tooMany = peerWindow(ACCOUNTS_PER_PEER, 600_000);

export interface AccountRouteDeps { store: Store; playing(id: string): boolean; universes: ReadonlySet<string> }

export function accountRoute(req: IncomingMessage, res: ServerResponse, url: URL, d: AccountRouteDeps): boolean {
  const p = url.pathname;
  if (recoveryRoute(req, res, url, d.store)) return true;
  if (p !== '/api/account' && !p.startsWith('/api/characters')) return false;
  const post = req.method === 'POST';
  if (p === '/api/account' && post) {
    if (tooMany(req.socket.remoteAddress ?? 'unknown')) { answer(res, 429, { error: 'Too many new accounts from here. Try again later.' }); return true; }
    // Its recovery code comes with it, shown once (the browser offers to save it as a password).
    guarded(res, 'making an account', async () => {
      const a = await d.store.createAccount();
      answer(res, 200, { key: a.key, login: a.login, code: await freshRecovery(d.store, a.id) });
    });
    return true;
  }
  guarded(res, p, async () => {
    const account = await accountOf(req, res, d.store);
    if (!account) return;
    if (p === '/api/account') { answer(res, 200, { login: account.login, recovery: account.recovery }); return; }
    if (p === '/api/characters' && !post) {
      const universe = String(url.searchParams.get('universe') ?? '');
      if (!d.universes.has(universe)) { answer(res, 400, { error: 'No such universe.' }); return; }
      answer(res, 200, { characters: await d.store.characters(account.id, universe) });
      return;
    }
    if (p === '/api/characters/holdings' && !post) {
      // What one of theirs holds in each of its games (server/holdings.ts), theirs only.
      const id = String(url.searchParams.get('id') ?? '').replace(/[^\w-]/g, '').slice(0, 40);
      if (!id || !await d.store.ownedCharacter(account.id, id)) { answer(res, 404, { error: 'No such character.' }); return; }
      answer(res, 200, { games: await d.store.holdings(id) });
      return;
    }
    if (!post) { answer(res, 405, { error: 'POST only.' }); return; }
    const body = (await readJson(req, p === '/api/characters/claim' ? 2_000_000 : 16_384)) as Record<string, unknown> | null;
    if (!body || typeof body !== 'object') { answer(res, 400, { error: 'That request could not be read.' }); return; }
    if (p === '/api/characters') { await create(res, d, account.id, body); return; }
    if (p === '/api/characters/claim') { await claim(res, d, account.id, account.login, body); return; }
    const id = String(body.id ?? '').replace(/[^\w-]/g, '').slice(0, 40);
    const c = id ? await d.store.ownedCharacter(account.id, id) : null;
    if (!c) { answer(res, 404, { error: 'That character is no longer available.' }); return; }
    if (p !== '/api/characters/edit' && p !== '/api/characters/delete') { answer(res, 404, { error: 'No such call.' }); return; }
    // Not while they're in a game, on this server or another (a deploy's overlap): held meanwhile.
    const held = await whileHeld(d.store, id, d.playing, async () => {
      if (p === '/api/characters/edit') await edit(res, d, account.id, c, body);
      else { await d.store.deleteCharacter(account.id, id); answer(res, 200, { ok: true }); }
    });
    if ('busy' in held) answer(res, 409, { error: `${c.name} is in a game right now. Leave it first.` });
  });
  return true;
}

async function create(res: ServerResponse, d: AccountRouteDeps, account: string, b: Record<string, unknown>): Promise<void> {
  const universe = String(b.universe ?? ''), name = cleanName(b.name);
  if (!d.universes.has(universe)) { answer(res, 400, { error: 'No such universe.' }); return; }
  if (!name) { answer(res, 400, { error: BAD_NAME }); return; }
  if ((await d.store.characters(account, universe)).length >= MAX_CHARACTERS) { answer(res, 409, { error: `You already have ${MAX_CHARACTERS} characters. Delete one first.` }); return; }
  const now = Date.now();
  const c: CharacterSave = { id: randomBytes(8).toString('hex'), universe, name, look: cleanLook(b.look), voice: cleanVoice(b.voice), created: now, lastPlayed: now,
    cash: RULES.startCash, bank: 0, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {} };
  if (hasRules(b.rules as never)) c.rules = cleanRules(b.rules as never);
  const out = await d.store.createCharacter(account, c);
  if (typeof out === 'string') answer(res, 409, { error: out }); else answer(res, 200, { character: out });
}

export const importDigest = (login: string, raw: unknown) =>
  createHash('sha256').update(JSON.stringify([login, raw])).digest('hex');

/** A browser's characters into its account, as they are; each answered (claimed, already theirs, a
 *  name someone has, another account's). */
async function claim(res: ServerResponse, d: AccountRouteDeps, account: string, login: string, b: Record<string, unknown>): Promise<void> {
  if (process.env.CLAIMS_CLOSED === '1') { answer(res, 410, { error: 'Bringing in characters from before accounts has ended.' }); return; }
  const list = Array.isArray(b.characters) ? b.characters.slice(0, MAX_CHARACTERS * 2) : [];
  const results: { id: string; result: Claim | 'bad' }[] = [];
  for (const raw of list) {
    // Browser storage cannot prove ownership or balances. Only import an exact
    // operator-reviewed record, scoped to this login. Never accept a client hash.
    const c = sanitizeCharacter(raw);
    const id = String((raw as { id?: unknown })?.id ?? '');
    if (!c || !d.universes.has(c.universe)) { results.push({ id, result: 'bad' }); continue; }
    if (await d.store.ownedCharacter(account, c.id)) { results.push({ id: c.id, result: 'mine' }); continue; }
    if (c.universe === 'bayhaven' && !process.env.GRIDLOCK_APPROVED_IMPORTS?.split(',').includes(importDigest(login, raw))) {
      results.push({ id: c.id, result: 'pending' });
      continue;
    }
    if (list.length === 1 && typeof b.rename === 'string') {
      const name = cleanName(b.rename);
      if (!name) { results.push({ id, result: 'bad' }); continue; }
      c.name = name;
    }
    // (Never later than now: a browser's clock ahead would hold off the server's writes, which are
    // kept only when newer: CharacterWrite.at.)
    results.push({ id: c.id, result: await d.store.claimCharacter(account, { ...c, games: undefined, lastPlayed: Math.min(Number(c.lastPlayed) || 0, Date.now()) }) });
  }
  answer(res, 200, { results });
}

/** A new name, look or voice. A new name is remembered by the story missions that knew the old one. */
async function edit(res: ServerResponse, d: AccountRouteDeps, account: string, c: CharacterSave, b: Record<string, unknown>): Promise<void> {
  const change: CharacterEdit = {};
  if (b.look !== undefined) change.look = cleanLook(b.look);
  if (b.voice !== undefined) change.voice = cleanVoice(b.voice);
  if (b.name !== undefined) {
    const named = nameChange(c, b.name);
    if (!named) { answer(res, 400, { error: BAD_NAME }); return; }
    Object.assign(change, named);
  }
  const why = await d.store.editCharacter(account, c.id, change);
  if (why) answer(res, 409, { error: why }); else answer(res, 200, { character: await d.store.ownedCharacter(account, c.id) });
}
