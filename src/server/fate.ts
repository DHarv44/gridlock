// What hardcore rules (shared/hardcore.ts) have made of a character, kept by the server in a file of
// its own (persist.ts readCharacterFile), the same for every room: the rules it was made with (once
// recorded, they can't be dropped), the memorial once One Life has ended it, and a jail sentence.
// A browser can forget or edit its copy; this one decides who may come in.
import { type Fate, GAME_DAY_MS, type HardRules, lockedBy, type Memorial, rulesIn, sentenceDays } from '../shared/hardcore';
import type { CharacterSave } from '../shared/packs';
import { readCharacterFile, writeCharacterFile } from './persist';
import type { Player } from './game/entities';
import type { World } from './game/world';

interface Stored extends Fate { rules?: HardRules }

const KIND = 'fate';
const read = (id: string): Stored => readCharacterFile<Stored>(KIND, id) ?? {};

/** At the door: the character's rules (theirs as recorded, and any new ones they've brought, which
 *  are recorded now), what's become of them, and why they can't come in; a sentence served is
 *  struck off, and they start at the gate of the station they were held at (`release`). */
export function admit(c: CharacterSave, now = Date.now()): { rules: HardRules; fate: Fate; refuse?: string; release?: { x: number; y: number } } {
  const s = read(c.id);
  const rules = rulesIn(s.rules, c.rules ?? {});
  const fate: Fate = { ...(s.dead ? { dead: s.dead } : {}), ...(s.jail ? { jail: s.jail } : {}) };
  const locked = lockedBy(fate, now);
  if (locked === 'dead') return { rules, fate, refuse: `${c.name} is dead. ${s.dead!.cause}.` };
  if (locked === 'jail') return { rules, fate, refuse: `${c.name} is inside until ${new Date(s.jail!.until).toLocaleString('en-GB', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}.` };
  const served = s.jail;
  const newRules = !!rules.oneLife !== !!s.rules?.oneLife || !!rules.jailTime !== !!s.rules?.jailTime;
  if (served || newRules) writeCharacterFile(KIND, c.id, { rules });
  return { rules, fate: {}, ...(served?.at ? { release: { x: served.at[0], y: served.at[1] } } : {}) };
}

/** Sent down (Jail Time): the sentence, recorded, at the police station nearest where they were
 *  caught. Null if a bust here isn't time (no Jail Time, or a guest). */
export function sendDown(w: World, pl: Player, now = Date.now()): NonNullable<Fate['jail']> | null {
  if (!pl.character || !rulesOf(w, pl).jailTime) return null;
  const days = sentenceDays(pl.hard?.caught ?? pl.wanted, Object.values(pl.felonies).reduce((a, n) => a + n, 0));
  const p = w.peds.get(pl.pid), pos = p ? w.pedPos(p) : { x: 0, y: 0 };
  let at: [number, number] | undefined, best = Infinity;
  for (const s of w.city.services) {
    if (s.verb !== 'police') continue;
    const d = Math.hypot(s.x - pos.x, s.y - pos.y);
    if (d < best) { best = d; at = [s.x, s.y]; }
  }
  const jail = { until: now + days * GAME_DAY_MS, days, ...(at ? { at } : {}) };
  const s = read(pl.character.id);
  writeCharacterFile(KIND, pl.character.id, { ...s, rules: rulesIn(s.rules, pl.hard?.rules ?? {}), jail });
  return jail;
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
