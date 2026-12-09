// Players for checks that join through the lobby (docs/ACCOUNTS-DB.md: no guests, a hello names one
// of its account's characters). `hi` seeds the process's memory store (a Lobby made in the check);
// `netHi` makes them over HTTP on a server the check started.
import { RULES, UNIVERSE, type CharacterSave, DEFAULT_LOOK } from '../src/shared/packs';
import { createHash } from 'node:crypto';
import { memoryStore } from '../src/server/db/memoryStore';
import type { MemoryStore } from '../src/server/db/memoryStore';

/** A character for a check: its id from its name (the same name, the same character). */
export function character(name: string, over: Partial<CharacterSave> = {}): CharacterSave {
  const id = createHash('sha256').update(name).digest('hex').slice(0, 16);
  return { id, universe: UNIVERSE.id, name, look: DEFAULT_LOOK, created: 1, lastPlayed: 1, cash: RULES.startCash, bank: 0, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {}, ...over };
}

/** What a hello carries for this character (or name): its account's key and its id. The character is
 *  put in the store as given (a check's own cash, cars, rules) the first time; after that the
 *  store's copy is the one played. */
export function hi(who: { name?: string; [k: string]: unknown } | string, store: MemoryStore = memoryStore()): { key: string; charId: string } {
  const c = typeof who === 'string' ? character(who) : { ...character(who.name ?? 'Check'), ...who } as CharacterSave;
  return { key: store.accounts.playerSync(c), charId: c.id };
}

/** The same, on a server over HTTP: a new account, and a character made in it. */
export async function netHi(base: string, name: string): Promise<{ key: string; charId: string; char: CharacterSave }> {
  const made = await fetch(`${base}/api/account`, { method: 'POST' }).then((r) => r.json()) as { key?: string; error?: string };
  if (!made.key) throw Error(`no account: ${made.error}`);
  const r = await fetch(`${base}/api/characters`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-gridlock-key': made.key },
    body: JSON.stringify({ universe: UNIVERSE.id, name, look: DEFAULT_LOOK }) }).then((x) => x.json()) as { character?: CharacterSave; error?: string };
  if (!r.character) throw Error(`no character: ${r.error}`);
  return { key: made.key, charId: r.character.id, char: r.character };
}
