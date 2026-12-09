// This browser's copy of the player's characters (local storage): the server keeps the real ones
// (lobby/serverCharacters.ts refreshes this from it, and a game's progress updates it as you play), so
// it shows them at once and keeps each one's list of games. Editing it changes nothing on the server.
// Each is tagged with its universe (UNIVERSE.id); only this universe's characters are listed.
import { type CharacterProgress, type CharacterSave, cleanLook, cleanVoice, type PlayedGame, UNIVERSE } from '../../shared/packs';
import { cleanRules, type Fate, type HardRules, hasRules } from '../../shared/hardcore';
import { carryOver, CHARACTER_KEY, mergeProgress } from './characterPersistence';

// v3: the builder's looks (body, clothes, facial hair, accessories). Characters are kept when the
// save changes: v2's come across once, with whatever of their look still fits (the user's call,
// 2026-12-02: losing them locked them out of their games).
const KEY = CHARACTER_KEY;
let warnedMigration = false;

/** Every character in storage, from any universe (kept when saving). */
/** Saves from before stats were kept counted every crime on the record: those were stats; the
 *  record starts clean (only busts go on it). The server does the same (server/characters.ts). */
const statsApart = (c: CharacterSave): CharacterSave => (c.crimes ? c : { ...c, crimes: c.felonies ?? {}, felonies: {} });

function loadAll(): CharacterSave[] {
  try {
    try { carryOver(localStorage, (c) => ({ ...c, look: cleanLook(c.look), voice: cleanVoice(c.voice) })); }
    catch (error) {
      if (!warnedMigration) {
        console.warn('[characters] Could not import older characters; the originals are kept for retry.', error);
        warnedMigration = true;
      }
    }
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? (raw as CharacterSave[]).filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string').map(statsApart) : [];
  } catch {
    return [];
  }
}

/** This universe's characters. */
export function loadCharacters(): CharacterSave[] {
  try {
    return loadAll().filter((c) => c.universe === UNIVERSE.id);
  } catch {
    return [];
  }
}

function store(list: CharacterSave[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* full or blocked: nothing we can do */ }
}

/** The server's copy of a character into this browser's (lobby/serverCharacters.ts): its list of
 *  games stays (kept only here), unless `fresh` (started over: none played yet). */
export function cacheCharacter(c: CharacterSave, fresh = false): void {
  const list = loadAll();
  const i = list.findIndex((x) => x.id === c.id);
  const games = fresh ? undefined : list[i]?.games;
  const next = { ...c, ...(games ? { games } : {}) };
  if (i >= 0) list[i] = next; else list.unshift(next);
  store(list);
}

/** This universe's characters as the server has them (plus any waiting on a new name); other
 *  universes' stay as they are, and each keeps its list of games. */
export function replaceCharacters(next: CharacterSave[]): void {
  const all = loadAll(), games = new Map(all.map((c) => [c.id, c.games] as const));
  store([...all.filter((c) => c.universe !== UNIVERSE.id),
    ...next.map((c) => { const g = games.get(c.id); return g ? { ...c, games: g } : c; })]);
}

export function dropCharacter(id: string): void {
  store(loadAll().filter((c) => c.id !== id));
}

/** Time in a game (seconds) onto this browser's copy of a character's play time, to show it as it
 *  grows; the server counts its own (the room's), which replaces this the next time it's loaded. */
export function addPlayTime(id: string, secs: number): void {
  const list = loadAll();
  const c = list.find((x) => x.id === id);
  if (!c || !(secs > 0)) return;
  c.played = (c.played ?? 0) + secs;
  const today = new Date().toLocaleDateString('en-CA');
  if (c.lastDay !== today) { c.lastDay = today; c.days = (c.days ?? 0) + 1; }
  store(list);
}

/** Play time to read: 45m, 3h 20m, 2d 5h. */
export function playTime(secs = 0): string {
  const m = Math.floor(secs / 60), h = Math.floor(m / 60), d = Math.floor(h / 24);
  return d ? `${d}d ${h % 24}h` : h ? `${h}h ${m % 60}m` : `${m}m`;
}

/** Saves progress the server sent for a character. */
/** A character's hardcore rules and fate from the server (server/fate.ts). */
export function saveFate(id: string, rules?: HardRules, fate?: Fate): void {
  const list = loadAll();
  const c = list.find((x) => x.id === id);
  if (!c) return;
  if (hasRules(rules)) c.rules = cleanRules(rules);
  if (fate?.dead || fate?.jail) c.fate = fate; else delete c.fate;
  store(list);
}

export function saveProgress(id: string, p: CharacterProgress): void {
  const list = loadAll();
  const c = list.find((x) => x.id === id);
  if (!c) return; // deleted meanwhile
  mergeProgress(c, p);
  // Still playing in that game: it's the one they last played.
  if (p.last?.room) played(c, p.last.room, {});
  store(list);
}

/** How many games a character remembers (the oldest drop off). */
const GAMES_KEPT = 40;

/** A character's games, last played first (none yet for one made before this was kept: Continue
 *  still finds their last game, CharacterLast.room). */
export const gamesOf = (c: CharacterSave): PlayedGame[] => c.games ?? [];

/** Notes a character's game: just joined, or more about it (its name, mode and whether it's private,
 *  from the server). */
export function noteGame(id: string, code: string, about: Partial<Pick<PlayedGame, 'name' | 'mode' | 'private'>> = {}): void {
  const list = loadAll();
  const c = list.find((x) => x.id === id);
  if (!c) return;
  played(c, code, about);
  store(list);
}

/** Takes games off a character's list, and off Continue (removed, or deleted by their host:
 *  server/deleteGame.ts). Where they last stood stays. */
export function forgetGames(id: string, codes: string[]): void {
  const list = loadAll();
  const c = list.find((x) => x.id === id);
  if (!c || !codes.length) return;
  c.games = gamesOf(c).filter((g) => !codes.includes(g.code));
  if (c.last && codes.includes(c.last.room)) c.last.room = '';
  store(list);
}

function played(c: CharacterSave, code: string, about: Partial<Pick<PlayedGame, 'name' | 'mode' | 'private'>>): void {
  const now = Date.now(), games = gamesOf(c);
  const was = games.find((g) => g.code === code);
  const g: PlayedGame = { code, name: about.name ?? was?.name ?? '', mode: about.mode ?? was?.mode ?? '', first: was?.first ?? now, at: now };
  if (about.private ?? was?.private) g.private = true;
  c.games = [g, ...games.filter((x) => x.code !== code)].slice(0, GAMES_KEPT);
}
