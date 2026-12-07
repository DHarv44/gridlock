// The player's characters, kept in this browser's local storage: looks, cash, cars, record,
// respect. Taken along when joining a game; the server sends progress back to save here. Each is
// tagged with its universe (UNIVERSE.id); only this universe's characters are listed.
import { STORY, type CharacterProgress, type CharacterSave, cleanLook, cleanName, cleanVoice, MAX_CHARACTERS, type PlayedGame, RULES, UNIVERSE } from '../../shared/packs';
import { cleanRules, type Fate, type HardRules, hasRules, inheritance } from '../../shared/hardcore';

// v3: the builder's looks (body, clothes, facial hair, accessories). Characters are kept when the
// save changes: v2's come across once, with whatever of their look still fits (the user's call,
// 2026-12-02: losing them locked them out of their games).
const KEY = 'gridlock.characters.v3';
const OLD = 'gridlock.characters.v2';
const CARRIED = 'gridlock.characters.v2.carried';

/** v2's characters, their looks cleaned to v3, added to v3's (once; any made since are kept). */
function carryOver(): void {
  if (localStorage.getItem(CARRIED) !== null) return;
  localStorage.setItem(CARRIED, '1');
  const raw = JSON.parse(localStorage.getItem(OLD) ?? 'null') as unknown;
  if (!Array.isArray(raw)) return;
  const now = JSON.parse(localStorage.getItem(KEY) ?? '[]') as CharacterSave[];
  const have = new Set(now.map((c) => c?.id));
  const old = (raw as CharacterSave[]).filter((c) => c && typeof c.id === 'string' && typeof c.name === 'string' && !have.has(c.id))
    .map((c) => ({ ...c, look: cleanLook(c.look), voice: cleanVoice(c.voice) }));
  if (old.length) localStorage.setItem(KEY, JSON.stringify([...now, ...old]));
}

/** Every character in storage, from any universe (kept when saving). */
/** Saves from before stats were kept counted every crime on the record: those were stats; the
 *  record starts clean (only busts go on it). The server does the same (server/characters.ts). */
const statsApart = (c: CharacterSave): CharacterSave => (c.crimes ? c : { ...c, crimes: c.felonies ?? {}, felonies: {} });

function loadAll(): CharacterSave[] {
  try {
    try { carryOver(); } catch { /* unreadable: start over */ }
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

/** Makes a new character, or returns why it can't. */
export function createCharacter(rawName: string, look: unknown, voice?: string, rules?: HardRules): CharacterSave | string {
  const name = cleanName(rawName);
  if (!name) return 'Names need 2–16 letters or digits.';
  const list = loadCharacters();
  if (list.length >= MAX_CHARACTERS) return `You already have ${MAX_CHARACTERS} characters. Delete one first.`;
  if (list.some((c) => c.name.toLowerCase() === name.toLowerCase())) return 'You already have a character with that name.';
  const now = Date.now();
  const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const c: CharacterSave = { id, universe: UNIVERSE.id, name, look: cleanLook(look), voice: cleanVoice(voice), created: now, lastPlayed: now, cash: RULES.startCash, bank: 0, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {} };
  if (hasRules(rules)) c.rules = cleanRules(rules);
  // What the last One Life character to fall leaves the next one made (nothing yet: shared/hardcore.ts
  // inheritance; a real one would also need marking as passed on, so it's only had once).
  const fallen = list.map((x) => x.fate?.dead).filter((m) => !!m).sort((a, b) => b.at - a.at)[0];
  if (fallen) Object.assign(c, inheritance(fallen));
  store([c, ...loadAll()]);
  return c;
}

/** Edit one saved identity in place. Record the old name only the first time it changes
 *  after a marked mission, including for characters who finished it on an older build. */
export function updateLook(id: string, look: unknown, voice?: string, rawName?: string): string | undefined {
  const list = loadAll();
  const c = list.find((x) => x.id === id);
  if (!c) return 'That character is no longer available.';
  const name = rawName === undefined ? c.name : cleanName(rawName);
  if (!name) return 'Names need 2–16 letters or digits.';
  if (name.toLowerCase() !== c.name.toLowerCase()) {
    if (list.some(other => other.id !== id && other.universe === c.universe && other.name.toLowerCase() === name.toLowerCase())) {
      return 'You already have a character with that name.';
    }
    c.originalName ??= c.name;
    const identity = c.identity ??= { changes: 0, namesAt: {} };
    for (const m of STORY) {
      if (m.rememberName && c.met?.includes(`story:${m.id}`)) identity.namesAt[m.id] ??= c.name;
    }
    identity.changes++;
  }
  c.name = name;
  c.look = cleanLook(look);
  c.voice = cleanVoice(voice);
  store(list);
}

/** A character started over (the server's agreed: lobby.ts startOver): their name, look, voice,
 *  hardcore rules, when they were made and their play time stay; everything else is as a new
 *  character's (no games played, nobody's phoned them). */
export function startOverCharacter(id: string): void {
  const list = loadAll();
  const i = list.findIndex((c) => c.id === id);
  if (i < 0) return;
  const { universe, name, originalName, look, voice, created, lastPlayed, played, days, lastDay, rules, fate } = list[i];
  const identity = list[i].identity;
  list[i] = { id, universe, name, originalName, look, voice, created, lastPlayed, played, days, lastDay, rules, fate,
    ...(identity ? { identity: { changes: identity.changes, namesAt: {} } } : {}),
    cash: RULES.startCash, bank: 0, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {} };
  store(list);
}

export function deleteCharacter(id: string): void {
  store(loadAll().filter((c) => c.id !== id));
}

/** Time in a game (seconds) onto a character's play time; today counted among the days they've played. */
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
  Object.assign(c, { cash: p.cash, bank: p.bank, crapsReceipt: p.crapsReceipt, handoverReceipts: p.handoverReceipts, garage: p.garage, felonies: p.felonies, crimes: p.crimes ?? c.crimes, deaths: p.deaths, xp: p.xp ?? c.xp, skills: p.skills ?? c.skills, respect: p.respect, met: p.met ?? c.met, cover: p.cover ?? c.cover, gear: p.gear ?? c.gear, robots: p.robots ?? c.robots, mods: p.mods ?? c.mods, lastPlayed: Date.now() });
  if (p.identity) {
    c.identity = { changes: Math.max(c.identity?.changes ?? 0, p.identity.changes),
      namesAt: { ...c.identity?.namesAt, ...p.identity.namesAt } };
  }
  // No spot while dead or busted: keep the last good one.
  if (p.last) c.last = p.last;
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
