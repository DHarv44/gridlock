// The dartboard: what a dart scores where it lands, where to aim for a number, and the checkout a
// thrower goes for counting down (the games played on it: dartsGame.ts). Millimetres on the board, its
// middle at (0, 0), +y up the board (20 at the top).

/** The numbers round the board, clockwise from the top. */
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
/** Ring radii (mm): bullseye, outer bull, the treble ring, the double ring (outer edge: off the board past it). */
export const BULL = 6.35, OUTER_BULL = 15.9, TREBLE: [number, number] = [99, 107], DOUBLE: [number, number] = [162, 170];
export const BOARD = 225;

export interface Hit { score: number; mult: number; label: string }

/** A bullseye, treble or double is shown again in a slow 3D replay (client hud/dartReplay.ts), this
 *  long (s): the match waits it out before the next dart. */
export const shownAgain = (label: string): boolean => label === 'Bull' || /^[TD]\d/.test(label);
export const REPLAY_S = 2.9;

/** What a dart at (x, y) scores. */
export function hitAt(x: number, y: number): Hit {
  const r = Math.hypot(x, y);
  if (r <= BULL) return { score: 50, mult: 2, label: 'Bull' };
  if (r <= OUTER_BULL) return { score: 25, mult: 1, label: '25' };
  if (r > DOUBLE[1]) return { score: 0, mult: 0, label: 'Miss' };
  const deg = ((Math.atan2(x, y) * 180) / Math.PI + 360 + 9) % 360;
  const n = ORDER[Math.floor(deg / 18) % 20];
  const mult = r >= DOUBLE[0] ? 2 : r >= TREBLE[0] && r <= TREBLE[1] ? 3 : 1;
  return { score: n * mult, mult, label: mult === 3 ? `T${n}` : mult === 2 ? `D${n}` : `${n}` };
}

/** Where to aim for a target: a number's single (outer, fat part), treble or double, or the bull. */
export function aimFor(n: number, mult: number): { x: number; y: number } {
  if (n === 25 || n === 50) return { x: 0, y: 0 };
  const a = (ORDER.indexOf(n) * 18 * Math.PI) / 180;
  const r = mult === 3 ? (TREBLE[0] + TREBLE[1]) / 2 : mult === 2 ? (DOUBLE[0] + DOUBLE[1]) / 2 : 135;
  return { x: Math.sin(a) * r, y: Math.cos(a) * r };
}

/** What a thrower aims at with `left` to go: the double that finishes, a single that leaves one,
 *  the treble 20 while there's a way to go. */
export function target(left: number): { n: number; mult: number } {
  if (left === 50) return { n: 50, mult: 2 };
  if (left <= 40 && left % 2 === 0) return { n: left / 2, mult: 2 };
  // A good double to leave: 32, 40, 16, 20, 24, 36, 8...
  for (const want of [32, 40, 16, 24, 36, 20, 8, 12, 28, 4, 2]) {
    const need = left - want;
    if (need >= 1 && need <= 20) return { n: need, mult: 1 };
    if (need > 20 && need <= 60 && need % 3 === 0) return { n: need / 3, mult: 3 };
  }
  if (left > 60) return { n: 20, mult: 3 };
  return { n: Math.min(20, left - 2) || 1, mult: 1 };
}
