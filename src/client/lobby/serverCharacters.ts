// Characters live on the server (docs/ACCOUNTS-DB.md); this browser keeps a copy to show them at
// once (characterStore.ts), refreshed from the server here. The first visit after accounts claims the
// browser's characters into its account as they are; one whose name someone else claimed first waits
// here, marked, until the player picks a new name.
import { type CharacterSave, cleanName, UNIVERSE } from '../../shared/packs';
import type { HardRules } from '../../shared/hardcore';
import { accountKey, api, ensureAccount } from './account';
import { cacheCharacter, dropCharacter, loadCharacters, replaceCharacters } from './characterStore';

const CLAIMED_KEY = 'gridlock.claimed.v2.' + UNIVERSE.id;
const pref = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private window */ } },
};

type ClaimResult = 'claimed' | 'mine' | 'name' | 'taken' | 'bad' | 'full' | 'pending';

/** Claims what this browser has that the account doesn't yet (once, then only ones waiting on a new
 *  name), and refreshes the copy from the server. Null when done, or why it couldn't be. */
export async function syncCharacters(): Promise<string | null> {
  const key = await ensureAccount().catch(() => null);
  if (!key) return 'Unable to sync. Your local characters are unchanged.';
  const { login } = await api<{ login?: string }>('/api/account');
  if (!login || key !== accountKey()) return 'Unable to sync. Your local characters are unchanged.';
  const local = loadCharacters();
  const fresh = pref.get(CLAIMED_KEY) !== login;
  const backup = 'gridlock.pending.v1.' + UNIVERSE.id + '.' + login;
  // Keep rejected entries separate from playable characters. If there isn't
  // enough space to preserve the original, leave the active roster untouched.
  let pending: CharacterSave[] = [];
  try {
    const old = JSON.parse(pref.get(backup) ?? '[]') as CharacterSave[];
    pending = [...new Map([...old, ...local.filter(c => fresh || c.claim === 'name')].map(c => [c.id, c])).values()];
    if (pending.length) localStorage.setItem(backup, JSON.stringify(pending));
  } catch { return 'Cannot back up your local characters. Free browser storage and reload.'; }

  const outcome = new Map<string, ClaimResult>();
  if (pending.length) {
    const r = await api<{ results?: { id: string; result: ClaimResult }[] }>('/api/characters/claim', 'POST',
      { characters: pending.map((c) => ({ ...c, games: undefined, claim: undefined })) });
    if (r.error && r.status !== 410) return r.error;
    for (const x of r.results ?? []) outcome.set(x.id, x.result);
  }
  const r = await api<{ characters?: CharacterSave[] }>(`/api/characters?universe=${encodeURIComponent(UNIVERSE.id)}`);
  if (r.error || !r.characters) return r.error ?? 'Your characters couldn\'t be loaded.';
  // Waiting on a new name: kept here, marked, until it's claimed under one.
  const waiting = pending.filter((c) => outcome.get(c.id) === 'name' || (c.claim === 'name' && !outcome.has(c.id) && !r.characters!.some((s) => s.id === c.id)))
    .map((c) => ({ ...c, claim: 'name' as const }));
  if (key !== accountKey()) return 'Account changed. Reload to refresh your roster.';
  const missing = pending.filter(c => !r.characters!.some(s => s.id === c.id));
  for (const c of r.characters) {
    const games = pending.find(p => p.id === c.id)?.games;
    if (games) c.games = games;
  }
  if (!replaceCharacters([...r.characters, ...waiting])) return 'Cannot refresh the roster. Free browser storage and reload.';
  pref.set(CLAIMED_KEY, login);
  if (pending.length) pref.set(backup, JSON.stringify(missing));
  return missing.some(c => outcome.get(c.id) !== 'name')
    ? 'Unconfirmed characters are backed up on this browser. Contact the host to review the import.' : null;
}

/** A character that couldn't be claimed under its name, claimed under a new one. */
export async function claimRenamed(c: CharacterSave, rawName: string): Promise<string | null> {
  const name = cleanName(rawName);
  if (!name) return 'Names need 2–16 letters or digits.';
  const r = await api<{ results?: { id: string; result: ClaimResult }[] }>('/api/characters/claim', 'POST',
    { rename: name, characters: [{ ...c, games: undefined, claim: undefined }] });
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
  if (c.claim === 'name') {
    const error = await claimRenamed(c, name ?? c.name);
    if (error) return error;
  }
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
  if (c?.claim === 'name') {
    const backup = 'gridlock.pending.v1.' + UNIVERSE.id + '.' + pref.get(CLAIMED_KEY);
    try {
      const pending = JSON.parse(pref.get(backup) ?? '[]') as CharacterSave[];
      localStorage.setItem(backup, JSON.stringify(pending.filter(row => row.id !== id)));
    } catch { return 'Cannot update the backup.'; }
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
