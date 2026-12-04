// Hardcore rules (docs/PLAN.md, Game modes): One Life (a death is the end; the card stays as a
// memorial) and Jail Time (a bust is a sentence in game days, the character locked until it's
// served). A character picks them when they're made and keeps them; a game's host can make either
// one the rule for everyone in it (roomSettings.ts). The server keeps each character's fate
// (server/fate.ts), so clearing a browser's storage doesn't bring the dead back or open the cell.
import { RULES } from './packs';

export interface HardRules {
  oneLife?: boolean;
  jailTime?: boolean;
}

/** How a One Life character's story ended: what their card shows from then on. */
export interface Memorial {
  /** When they died (epoch ms) and how. */
  at: number;
  cause: string;
  /** Days they lived (game days played on), cash on hand at the end, and their record. */
  days: number;
  cash: number;
  felonies: Record<string, number>;
}

/** What has happened to a character that a game can't undo: dead, or serving time until `until`. */
export interface Fate {
  dead?: Memorial;
  /** Inside until `until` (epoch ms), `days` game days, at the police station at `at` (they walk
   *  out of its gate). */
  jail?: { until: number; days: number; at?: [number, number] };
}

/** A Jail Time sentence in game days: a day, a day more for each wanted star they were caught at,
 *  and one for every three felonies on their record (this bust's included); two weeks at most. */
export const sentenceDays = (wanted: number, felonies: number): number =>
  Math.min(14, 1 + Math.max(0, Math.floor(wanted)) + Math.floor(Math.max(0, felonies) / 3));

export const HARD_RULES: { key: keyof HardRules; label: string; about: string }[] = [
  { key: 'oneLife', label: 'One Life',
    about: 'A death is the end. The character can\'t be played again; their card stays as a memorial.' },
  { key: 'jailTime', label: 'Jail Time',
    about: 'A bust is a sentence in game days, longer the hotter you were and the longer your record. They can\'t be played until they\'re out.' },
];

export const cleanRules = (raw: unknown): HardRules => {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  return { ...(r.oneLife === true ? { oneLife: true } : {}), ...(r.jailTime === true ? { jailTime: true } : {}) };
};

/** The rules a character plays under in a game: their own, and any the host made everyone's. */
export const rulesIn = (own: HardRules | undefined, room: HardRules): HardRules => cleanRules({
  oneLife: own?.oneLife || room.oneLife, jailTime: own?.jailTime || room.jailTime,
});

export const hasRules = (r: HardRules | undefined): boolean => !!(r?.oneLife || r?.jailTime);
export const rulesLabel = (r: HardRules | undefined): string =>
  HARD_RULES.filter((h) => r?.[h.key]).map((h) => h.label).join(' · ');

/** Real time in a game day. */
export const GAME_DAY_MS = (24 * 60 / RULES.gameMinutesPerSecond) * 1000;

/** Why a character can't be played now (dead; inside), or null: they can. */
export function lockedBy(fate: Fate | undefined, now = Date.now()): 'dead' | 'jail' | null {
  if (fate?.dead) return 'dead';
  if (fate?.jail && fate.jail.until > now) return 'jail';
  return null;
}

/** "Died 4 Dec: killed by a cop". */
export const diedLine = (m: Memorial): string =>
  `Died ${new Date(m.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}: ${m.cause.charAt(0).toLowerCase()}${m.cause.slice(1)}`;

/** What a One Life character leaves the next one made after them. Undecided (docs/PLAN.md): for
 *  now nothing passes; an inheritance (some of the cash, the property) would be added here. */
export const inheritance = (_fallen: Memorial): { cash?: number } => ({});
