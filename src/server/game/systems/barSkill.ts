// A player's knack at pool, darts and shuffleboard (shared/games/barSkill.ts has the levels and what
// they do): XP earned at the bar tables, against a regular or another player, and the cue, darts or
// weights they carry. Pool: each ball pocketed on a shot that keeps the table, more for the 8 or 9
// that wins; darts: the points each dart scores, more for the checkout; shuffleboard: each point a
// frame scores; and a little for every game played out.
import { type BarSkill, type Knack, knackOf, SKILL_MAX, skillLevel, skillXpFor } from '../../../shared/games/barSkill';
import type { Player } from '../entities';
import { itemsWhere } from '../items/gear';
import type { World } from '../world';

export const XP = { ball: 3, gameWon: 20, gamePlayed: 5, dartPer: 20, checkout: 15, point: 3 };
const LEVEL_UP: Record<BarSkill, [string, string]> = {
  pool: ['Pool', 'you read the table further and put more on the ball'],
  darts: ['Darts', 'your hand steadies'],
  shuffleboard: ['Shuffleboard', 'your touch improves and you read the board further'],
};

/** What `pl` brings to a game now: their level, the best cue or darts on them. */
export const knack = (pl: Player, game: BarSkill): Knack => knackOf(game, pl.skills[game] ?? 0, itemsWhere(pl.gear, () => true).map((t) => t.i));

/** XP at a game; a level reached says so. */
export function gainSkill(w: World, pl: Player, game: BarSkill, amount: number): void {
  const n = Math.round(amount);
  if (!(n > 0)) return;
  const before = skillLevel(pl.skills[game] ?? 0);
  pl.skills[game] = Math.min(skillXpFor(SKILL_MAX), (pl.skills[game] ?? 0) + n);
  const after = skillLevel(pl.skills[game]);
  if (after > before) w.notify('info', `${LEVEL_UP[game][0]} level ${after}: ${LEVEL_UP[game][1]}.`, pl);
}
