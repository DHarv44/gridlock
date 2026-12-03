// Darts, 301, the pub way: each starts on 301 and throws three darts a turn, taking off what they
// score; finish exactly on 0 with a double (the bull counts as one). Going below 0, to 1, or to 0
// without a double is a bust: the turn's score is back as it was. Millimetres on the board, its
// middle at (0, 0), +y up the board (20 at the top).

/** The numbers round the board, clockwise from the top. */
export const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
/** Ring radii (mm): bullseye, outer bull, the treble ring, the double ring (outer edge: off the board past it). */
export const BULL = 6.35, OUTER_BULL = 15.9, TREBLE: [number, number] = [99, 107], DOUBLE: [number, number] = [162, 170];
export const BOARD = 225;
export const START = 301;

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

export interface Darts301 {
  left: [number, number];
  turn: number;
  /** This turn's darts: where they landed and what they scored. */
  darts: { x: number; y: number; hit: Hit }[];
  /** This turn went bust (it's over, whatever darts are left). */
  bust: boolean;
  /** What was left at the start of this turn (a bust goes back to it). */
  from: number;
  winner: number;
  said: string;
}

export function newDarts(first: number): Darts301 {
  return { left: [START, START], turn: first, darts: [], bust: false, from: START, winner: -1, said: '' };
}

/** A dart lands at (x, y). The turn passes after three, a bust or a checkout. */
export function throwDart(s: Darts301, x: number, y: number, names: [string, string]): void {
  if (s.winner >= 0 || turnDone(s)) return;
  const hit = hitAt(x, y), me = s.turn, who = names[me];
  s.darts.push({ x, y, hit });
  const after = s.left[me] - hit.score;
  if (after === 0 && hit.mult === 2) { s.left[me] = 0; s.winner = me; s.said = `${who} checks out on ${hit.label}!`; return; }
  if (after < 2) {
    s.left[me] = s.from;
    s.said = `${hit.label}. Bust! ${who} stays on ${s.from}.`;
    s.bust = true;
    return;
  }
  s.left[me] = after;
  s.said = s.darts.length === 3 ? `${who} scores ${s.from - after}. ${after} left.` : `${who}: ${hit.label}`;
}

/** The turn's over: three darts thrown, or a bust. */
export const turnDone = (s: Darts301) => s.darts.length >= 3 || s.bust;

/** After the third dart (shown for a moment), the next player's turn. */
export function nextTurn(s: Darts301): void {
  if (s.winner >= 0) return;
  s.turn = 1 - s.turn;
  s.darts = [];
  s.bust = false;
  s.from = s.left[s.turn];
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
