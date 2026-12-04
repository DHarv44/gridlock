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
  jail?: { until: number; days: number };
}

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
