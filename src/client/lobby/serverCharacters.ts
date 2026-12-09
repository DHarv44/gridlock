// Characters live on the server (docs/ACCOUNTS-DB.md); this browser keeps a copy to show them at
// once (characterStore.ts), refreshed from the server here. The first visit after accounts claims the
// browser's characters into its account as they are; one whose name someone else claimed first waits
// here, marked, until the player picks a new name.
import { type CharacterSave, cleanName, UNIVERSE } from '../../shared/packs';
import type { HardRules } from '../../shared/hardcore';
import { accountKey, api } from './account';
import { cacheCharacter, dropCharacter, loadCharacters, replaceCharacters } from './characterStore';

const CLAIMED_KEY = 'gridlock.claimed.v1';
const pref = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window */ } },
};

type ClaimResult = 'claimed' | 'mine' | 'name' | 'taken' | 'bad';

/** Claims what this browser has that the account doesn't yet (once, then only ones waiting on a new
 *  name), and refreshes the copy from the server. Null when done, or why it couldn't be. */
export async function syncCharacters(): Promise<string | null> {
  const local = loadCharacters();
  const fresh = pref.get(CLAIMED_KEY) !== accountKey() || !accountKey();
  const toClaim = local.filter((c) => fresh || c.claim === 'name');
  const outcome = new Map<string, ClaimResult>();
  if (toClaim.length) {
    const r = await api<{ results?: { id: string; result: ClaimResult }[] }>('/api/characters/claim', 'POST',
      { characters: toClaim.map((c) => ({ ...c, games: undefined, claim: undefined })) });
    if (r.error && r.status !== 410) return r.error;
    for (const x of r.results ?? []) outcome.set(x.id, x.result);
    if (!r.error) pref.set(CLAIMED_KEY, accountKey());
  }
  const r = await api<{ characters?: CharacterSave[] }>(`/api/characters?universe=${encodeURIComponent(UNIVERSE.id)}`);
  if (r.error || !r.characters) return r.error ?? 'Your characters couldn\'t be loaded.';
  // Waiting on a new name: kept here, marked, until it's claimed under one.
  const waiting = local.filter((c) => outcome.get(c.id) === 'name' || (c.claim === 'name' && !outcome.has(c.id) && !r.characters!.some((s) => s.id === c.id)))
    .map((c) => ({ ...c, claim: 'name' as const }));
  replaceCharacters([...r.characters, ...waiting]);
  return null;
}

/** A character that couldn't be claimed under its name, claimed under a new one. */
export async function claimRenamed(c: CharacterSave, rawName: string): Promise<string | null> {
  const name = cleanName(rawName);
  if (!name) return 'Names need 2–16 letters or digits.';
  const r = await api<{ results?: { id: string; result: ClaimResult }[] }>('/api/characters/claim', 'POST',
    { characters: [{ ...c, name, games: undefined, claim: undefined }] });
  if (r.error) return r.error;
  const result = r.results?.[0]?.result;
  if (result === 'name') return 'Someone already has a character with that name. Pick another.';
  if (result !== 'claimed' && result !== 'mine') return 'That character couldn\'t be brought in.';
  return syncCharacters();
}

export async function createCharacter(name: string, look: unknown, voice?: string, rules?: HardRules): Promise<CharacterSave | string> {
  const r = await api<{ character?: CharacterSave }>('/api/characters', 'POST', { universe: UNIVERSE.id, name, look, voice, rules });
  if (r.error || !r.character) return r.error ?? 'That character couldn\'t be made.';
  cacheCharacter(r.character);
  return r.character;
}

/** A new name, look or voice (a character waiting on a new name is claimed under it). */
export async function editCharacter(id: string, look: unknown, voice?: string, name?: string): Promise<string | null> {
  const c = loadCharacters().find((x) => x.id === id);
  if (!c) return 'That character is no longer available.';
  if (c.claim === 'name') return claimRenamed({ ...c, look: look as CharacterSave['look'], voice }, name ?? c.name);
  const r = await api<{ character?: CharacterSave }>('/api/characters/edit', 'POST', { id, look, voice, name });
  if (r.error || !r.character) return r.error ?? 'That character couldn\'t be changed.';
  cacheCharacter(r.character);
  return null;
}

export async function deleteCharacter(id: string): Promise<string | null> {
  const c = loadCharacters().find((x) => x.id === id);
  // One never claimed (waiting on a name) is only here.
  if (c?.claim !== 'name') {
    const r = await api('/api/characters/delete', 'POST', { id });
    if (r.error && r.status !== 404) return r.error;
  }
  dropCharacter(id);
  return null;
}

/** Starts a character over (the server checks their fate and resets its copy). */
export async function startOverCharacter(id: string): Promise<string | null> {
  const r = await api<{ character?: CharacterSave }>('/api/start-over', 'POST', { id, universe: UNIVERSE.id });
  if (r.error || !r.character) return r.error ?? 'They couldn\'t be started over just now.';
  cacheCharacter(r.character, true);
  return null;
}
