// What hardcore rules (shared/hardcore.ts) have made of a character, kept by the server in a file of
// its own (persist.ts readCharacterFile), the same for every room: the rules it was made with (once
// recorded, they can't be dropped), the memorial once One Life has ended it, and a jail sentence
// (served in a cell: game/systems/jail.ts). A browser can forget or edit its copy; this one decides
// who may come in, and where. A new deploy wipes these files, so a sentence also goes in the
// browser's save, which brings it back to a server that has lost it (admit).
import { type Fate, GAME_DAY_MS, type HardRules, inside, lockedBy, type Memorial, rulesIn, type Sentence, sentenceDays } from '../shared/hardcore';
import { gateOf, nearestJail, pickCell } from './game/systems/jail';
import type { CharacterSave } from '../shared/packs';
import { readCharacterFile, writeCharacterFile } from './persist';
import type { Player } from './game/entities';
import type { World } from './game/world';

interface Stored extends Fate { rules?: HardRules }

const KIND = 'fate';
const read = (id: string): Stored => readCharacterFile<Stored>(KIND, id) ?? {};
/** What's become of a character of `universe` (the lobby asks, for any universe: server/startOver.ts). */
export const fateOf = (id: string, universe?: string): Fate => readCharacterFile<Stored>(KIND, id, universe) ?? {};

/** At the door: the character's rules (theirs as recorded, and any new ones they've brought, which
 *  are recorded now), what's become of them, and why they can't come in (dead). A prisoner comes in
 *  to their cell (`jail`); a sentence served while away is struck off, and they start at the gate
 *  of the jail they were held at (`release`). */
export function admit(c: CharacterSave, now = Date.now()): { rules: HardRules; fate: Fate; refuse?: string; release?: { x: number; y: number }; jail?: NonNullable<Fate['jail']> } {
  // No file here (a new deploy wipes them; the browser's save outlives it): the sentence on the card
  // it brings (characters.ts sanitizeCharacter keeps it to the longest sentence from now), kept now.
  const kept = readCharacterFile<Stored>(KIND, c.id);
  const s: Stored = kept ?? (c.fate?.jail ? { rules: c.rules, jail: c.fate.jail } : {});
  if (!kept && s.jail && inside(s, now)) writeCharacterFile(KIND, c.id, { ...s, rules: rulesIn(s.rules, c.rules ?? {}) });
  const rules = rulesIn(s.rules, c.rules ?? {});
  if (lockedBy(s) === 'dead') return { rules, fate: { dead: s.dead }, refuse: `${c.name} is dead. ${s.dead!.cause}.` };
  if (lockedBy(s) === 'gone') return { rules, fate: { gone: s.gone }, refuse: `${c.name} checked out. They're done for good.` };
  if (s.jail && inside(s, now)) {
    if (newRules(rules, s)) writeCharacterFile(KIND, c.id, { ...s, rules });
    return { rules, fate: { jail: s.jail }, jail: s.jail };
  }
  const served = s.jail;
  if (served || newRules(rules, s)) writeCharacterFile(KIND, c.id, { rules });
  return { rules, fate: {}, ...(served?.at ? { release: { x: served.at[0], y: served.at[1] } } : {}) };
}

const newRules = (rules: HardRules, s: Stored) => !!rules.oneLife !== !!s.rules?.oneLife || !!rules.jailTime !== !!s.rules?.jailTime;

/** Sent down (Jail Time): the sentence, recorded, in a cell of the jail nearest where they were
 *  caught (game/systems/jail.ts). Null if a bust here isn't time (no Jail Time, a guest, or a town
 *  with nowhere to keep them). */
export function sendDown(w: World, pl: Player, now = Date.now()): NonNullable<Fate['jail']> | null {
  if (!pl.character || !rulesOf(w, pl).jailTime) return null;
  const p = w.peds.get(pl.pid), pos = p ? w.pedPos(p) : { x: 0, y: 0 };
  const stars = pl.hard?.caught ?? pl.wanted;
  const days = sentenceDays(stars, Object.values(pl.felonies).reduce((a, n) => a + n, 0));
  // A long sentence goes to the state prison; a short one to the nearest jail.
  const k = nearestJail(w, pos.x, pos.y, days);
  if (k < 0) return null;
  const jail: Sentence = { until: now + days * GAME_DAY_MS, days, at: gateOf(w.city.interiors[k]), jail: k, cell: pickCell(w, k, pl),
    charges: { ...(pl.hard?.charged ?? {}) }, stars: Math.floor(stars) };
  const s = read(pl.character.id);
  writeCharacterFile(KIND, pl.character.id, { ...s, rules: rulesIn(s.rules, pl.hard?.rules ?? {}), jail });
  return jail;
}

/** Checked out early (server/checkOut.ts): the sentence goes, and they're done for good. */
export function goneFor(id: string, now: number): void {
  const s = read(id);
  writeCharacterFile(KIND, id, { ...s, jail: undefined, gone: { at: now } });
}

/** Time served (while they're in the game): struck off. */
export function strikeOff(id: string): void {
  const s = read(id);
  if (s.jail) writeCharacterFile(KIND, id, { ...s, jail: undefined });
}

/** The rules a player is under in this game: their character's and the host's. */
export const rulesOf = (w: World, pl: Player): HardRules => (pl.character ? rulesIn(pl.hard?.rules, w.settings) : {});

/** A One Life character's death, made final: their memorial, recorded. Null if this death isn't
 *  the end of them (no One Life here, or a guest). */
export function endLife(w: World, pl: Player, now = Date.now()): Memorial | null {
  if (!pl.character || !rulesOf(w, pl).oneLife) return null;
  const h = pl.hard;
  const lived = (h?.played ?? 0) * 1000 + (now - (h?.joined ?? now));
  const m: Memorial = {
    at: now, cause: h?.diedOf?.cause ?? 'Wasted',
    days: Math.max(1, Math.ceil(lived / GAME_DAY_MS)),
    cash: h?.diedOf?.cash ?? pl.cash, felonies: { ...pl.felonies },
  };
  const s = read(pl.character.id);
  writeCharacterFile(KIND, pl.character.id, { ...s, rules: rulesIn(s.rules, h?.rules ?? {}), dead: m });
  return m;
}
