// Experience: what a player's done adds XP (RULES.xp: missions passed, hold-ups), and XP makes their
// level (shared/levels.ts). The HUD shows it from the snapshot and announces a gain and a level up;
// here a level up also says what it opens (RULES.levelUnlocks).
import { RULES } from '../../shared/packs';
import { levelOf, unlocksAt, xpFor } from '../../shared/levels';
import type { Player } from './entities';
import type { World } from './world';

/** Adds XP to a player, up to the top level's; what they reached says so. */
export function gainXp(w: World, pl: Player, amount: number): void {
  const n = Math.round(amount);
  if (!(n > 0)) return;
  const before = levelOf(pl.xp);
  pl.xp = Math.min(xpFor(RULES.maxLevel), pl.xp + n);
  const after = levelOf(pl.xp);
  for (let lv = before + 1; lv <= after; lv++) {
    for (const u of unlocksAt(lv)) w.notify('info', `Level ${lv}: ${u.label} unlocked.`, pl);
  }
}
