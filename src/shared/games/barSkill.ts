// Your knack at the bar games, shared by server and client: pool and darts each have their own XP
// (saved with the character, earned at the tables: server systems/barSkill.ts) and level, and the cue
// or darts you carry (an item's `play`, bought at the pawn shops) count as levels more. What a level
// does: at pool, how far the guide reads the shot (level 1, the line to the first ball and no more;
// then the balls' paths after the hit, then off the cushions, one more bounce every two levels) and
// how much english and draw you can put on; at darts, how much your hand sways, how fast the power
// meter runs, and how true the dart flies; at shuffleboard, how fast the meter runs, how true the
// weight slides, and how far the guide reads (the line down the board, then the knock-ons).
import { ITEMS } from '../packs';

export type BarSkill = 'pool' | 'darts' | 'shuffleboard';
export const BAR_SKILLS: BarSkill[] = ['pool', 'darts', 'shuffleboard'];
export const SKILL_MAX = 10;

/** XP it takes to reach a level from nothing (level 1: 0). A game of pool is worth about 40: level
 *  2 after a few games, 3 after about ten, 5 after thirty-odd, 10 after a hundred and fifty. */
export const skillXpFor = (level: number) => { const n = Math.max(0, Math.min(level, SKILL_MAX) - 1); return 150 * n + 60 * n * (n - 1); };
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
  return { after: lv <= 1 ? 0.12 : Math.min(4, 0.12 + 0.08 * (lv - 1) ** 1.7), bounces: Math.max(0, Math.min(3, Math.floor((lv - 1) / 3))) };
}
/** Pool: how far off centre you can strike the cue ball (0..1 of the ball's face). */
export const poolSpin = (k: Knack) => Math.min(1, 0.45 + 0.035 * (playLevel(k) - 1) + k.spin);

/** Darts: how far your hand drifts as you hold the throw (mm). */
export const dartsSway = (k: Knack) => Math.max(4, 16 - 1.1 * (playLevel(k) - 1)) * (1 - k.steady);
/** Darts: the power meter's sweeps a second (up and down is one). */
export const dartsMeter = (k: Knack) => Math.max(0.45, 1.25 - 0.07 * (playLevel(k) - 1)) * (1 - k.steady * 0.5);
/** Darts: the scatter on the dart's flight (mm, one standard deviation). */
export const dartsScatter = (k: Knack) => Math.max(1.5, 5 - 0.35 * (playLevel(k) - 1)) * (1 - k.steady * 0.5);
/** Darts: where the meter's best (0..1), how far off the board a full miss of it goes (mm up or down). */
export const METER_BEST = 0.7, METER_MM = 90;

/** Shuffleboard: the meter's sweeps a second. */
export const shuffleMeter = (k: Knack) => Math.max(0.35, 1.0 - 0.065 * (playLevel(k) - 1)) * (1 - k.steady * 0.5);
/** Shuffleboard: how far off the weight slides (one standard deviation): of its distance, and of its heading (radians). */
export function shuffleScatter(k: Knack): { power: number; angle: number } {
  const lv = playLevel(k) - 1, f = 1 - k.steady * 0.5;
  return { power: Math.max(0.008, 0.035 - 0.003 * lv) * f, angle: Math.max(0.003, 0.014 - 0.0012 * lv) * f };
}
/** Shuffleboard: how far the guide reads: the line down the board (m), and each weight's path after a knock (m). */
export function shuffleGuide(k: Knack): { reach: number; after: number } {
  const lv = playLevel(k);
  return { reach: Math.min(3.6, 0.8 + 0.3 * (lv - 1)), after: lv >= 4 ? Math.min(1.2, 0.15 * (lv - 3)) : 0 };
}
