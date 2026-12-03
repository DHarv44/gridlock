// Your knack at the bar games, shared by server and client: pool and darts each have their own XP
// (saved with the character, earned at the tables: server systems/barSkill.ts) and level, and the cue
// or darts you carry (an item's `play`, bought at the pawn shops) count as levels more. What a level
// does: at pool, how far the guide reads the shot (level 1, the line to the first ball and no more;
// then the balls' paths after the hit, then off the cushions, one more bounce every two levels) and
// how much english and draw you can put on; at darts, how much your hand sways, how fast the power
// meter runs, and how true the dart flies.
import { ITEMS } from '../packs';

export type BarSkill = 'pool' | 'darts';
export const BAR_SKILLS: BarSkill[] = ['pool', 'darts'];
export const SKILL_MAX = 10;

/** XP it takes to reach a level from nothing (level 1: 0). */
export const skillXpFor = (level: number) => { const n = Math.max(0, Math.min(level, SKILL_MAX) - 1); return 40 * n + 15 * n * (n - 1); };
export function skillLevel(xp: number): number {
  let lv = 1;
  while (lv < SKILL_MAX && xp >= skillXpFor(lv + 1)) lv++;
  return lv;
}

/** What you bring to a game: your level, and what the best of your gear for it adds. */
export interface Knack { level: number; xp: number; gear: string; levels: number; spin: number; steady: number }

/** The best of the items you carry for this game (by item index). */
export function knackOf(game: BarSkill, xp: number, items: number[]): Knack {
  let best: { name: string; levels: number; spin: number; steady: number } | null = null;
  for (const i of items) {
    const p = ITEMS[i]?.play;
    if (!p || p.game !== game) continue;
    const k = { name: ITEMS[i].name, levels: p.levels, spin: p.spin ?? 0, steady: p.steady ?? 0 };
    if (!best || k.levels * 10 + k.spin + k.steady > best.levels * 10 + best.spin + best.steady) best = k;
  }
  return { level: skillLevel(xp), xp, gear: best?.name ?? '', levels: best?.levels ?? 0, spin: best?.spin ?? 0, steady: best?.steady ?? 0 };
}
/** Level and gear together. */
export const playLevel = (k: Knack) => k.level + k.levels;

/** Pool: how far the guide reads the shot. `after`: metres of each ball's path shown past the hit;
 *  `bounces`: cushions it follows them off (the cue ball's line to the first ball is always there). */
export function poolGuide(k: Knack): { after: number; bounces: number } {
  const lv = playLevel(k);
  return { after: lv <= 1 ? 0.12 : Math.min(8, 0.3 * (lv - 1) ** 1.4), bounces: Math.max(0, Math.min(5, Math.floor(lv / 2))) };
}
/** Pool: how far off centre you can strike the cue ball (0..1 of the ball's face). */
export const poolSpin = (k: Knack) => Math.min(1, 0.45 + 0.05 * (playLevel(k) - 1) + k.spin);

/** Darts: how far your hand drifts as you hold the throw (mm). */
export const dartsSway = (k: Knack) => Math.max(4, 16 - 1.1 * (playLevel(k) - 1)) * (1 - k.steady);
/** Darts: the power meter's sweeps a second (up and down is one). */
export const dartsMeter = (k: Knack) => Math.max(0.45, 1.25 - 0.07 * (playLevel(k) - 1)) * (1 - k.steady * 0.5);
/** Darts: the scatter on the dart's flight (mm, one standard deviation). */
export const dartsScatter = (k: Knack) => Math.max(1.5, 5 - 0.35 * (playLevel(k) - 1)) * (1 - k.steady * 0.5);
/** Darts: where the meter's best (0..1), how far off the board a full miss of it goes (mm up or down). */
export const METER_BEST = 0.7, METER_MM = 90;
