// Levels from experience (XP), shared by server and client: a level's XP from the pack's curve
// (RULES.xpCurve: level 2 at the first, each step after it the second more than the last), the
// level an XP total makes, how far into it you are, and what a level unlocks (RULES.levelUnlocks).
import { RULES } from './packs';

/** XP it takes to reach a level from nothing (level 1: 0). */
export function xpFor(level: number): number {
  const [first, more] = RULES.xpCurve, n = Math.max(0, Math.min(level, RULES.maxLevel) - 1);
  return n * first + (more * n * (n - 1)) / 2;
}

/** The level an XP total makes (1 up to RULES.maxLevel). */
export function levelOf(xp: number): number {
  let lv = 1;
  while (lv < RULES.maxLevel && xp >= xpFor(lv + 1)) lv++;
  return lv;
}

/** Where an XP total stands: its level, the XP into it, and the XP that level takes (0 at the top). */
export function levelProgress(xp: number): { level: number; into: number; need: number } {
  const level = levelOf(xp), at = xpFor(level);
  return { level, into: xp - at, need: level >= RULES.maxLevel ? 0 : xpFor(level + 1) - at };
}

/** Whether `id` is open to someone with this XP: anything no level holds back is. */
export function unlocked(xp: number, id: string): boolean {
  const u = RULES.levelUnlocks.find((x) => x.id === id);
  return !u || levelOf(xp) >= u.level;
}

/** What opens up at exactly this level (the level-up notice). */
export const unlocksAt = (level: number) => RULES.levelUnlocks.filter((u) => u.level === level);
