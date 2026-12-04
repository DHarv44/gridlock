// Bar keno, the way the lottery runs it in bars: a screen on the wall draws twenty numbers of eighty
// every so often, the same draw for everyone in the bar. You fill a ticket: one to ten numbers (your
// spots), a bet a draw, how many draws in a row it plays. Each draw pays by how many of your spots
// it caught, from the bar's pay table (the pack's TableSpec.keno: what a dollar pays for each catch,
// a row for each number of spots). Pure rules: the server draws (systems/keno.ts), the screen shows.

/** The board's numbers, how many a draw draws, the most spots a ticket can mark. */
export const KENO_NUMBERS = 80, KENO_DRAWN = 20, KENO_MAX_SPOTS = 10;

/** A bar's keno: seconds between draws; `pays[spots][caught]`: what a dollar bet pays. */
export interface KenoSpec { every: number; pays: number[][]; bets: number[]; draws: number[] }

/** Twenty different numbers, 1 to 80, in the order they came out. */
export function kenoDraw(rand: () => number): number[] {
  const pool = Array.from({ length: KENO_NUMBERS }, (_, i) => i + 1), out: number[] = [];
  for (let k = 0; k < KENO_DRAWN; k++) out.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  return out;
}

/** How many of your spots the draw caught. */
export const kenoCaught = (spots: number[], drawn: number[]) => spots.filter((n) => drawn.includes(n)).length;

/** What a draw pays a ticket (its bet a draw), by the pay table. */
export const kenoPay = (spec: KenoSpec, spots: number, caught: number, bet: number) => (spec.pays[spots]?.[caught] ?? 0) * bet;

/** A ticket's spots, made good: whole numbers on the board, no repeats, one to ten of them. */
export function kenoSpots(k: unknown): number[] | null {
  if (!Array.isArray(k)) return null;
  const s = [...new Set(k.map(Number))].filter((n) => Number.isInteger(n) && n >= 1 && n <= KENO_NUMBERS);
  return s.length >= 1 && s.length <= KENO_MAX_SPOTS && s.length === k.length ? s.sort((a, b) => a - b) : null;
}

/** Quick pick: `n` numbers the house picks for you. */
export function kenoQuickPick(n: number, rand: () => number): number[] {
  return kenoDraw(rand).slice(0, Math.max(1, Math.min(KENO_MAX_SPOTS, n))).sort((a, b) => a - b);
}
