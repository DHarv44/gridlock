// Shuffleboard's rules, the bar way (singles): four weights a side, red and blue, thrown in turn from
// the same end, a frame when all eight are down. Only the side with the weight furthest down the
// board scores that frame: a point for each of theirs past the other side's best, by its zone
// (games/shuffleboard.ts). A weight short of the foul line is taken off as soon as it stops. Whoever
// scores throws first next frame, so the other side has the hammer (the last throw); nobody scores
// and the hammer stays where it was. First to 15 wins.
import { frameScore, sideOf, simulate, type Slide, type SlideEvents, type Weight, zoneOf } from './shuffleboard';

export const TARGET = 15, PER_SIDE = 4;

export interface ShuffleGame {
  weights: Weight[];
  score: [number, number];
  /** Who threw first this frame (the other side has the hammer). */
  first: number;
  turn: number;
  /** Weights thrown this frame (0..8). */
  thrown: number;
  frame: number;
  /** What each side scored in each frame played (the scoreboard's tally). */
  frames: [number, number][];
  winner: number;
  said: string;
}

export function newShuffle(first: number): ShuffleGame {
  return { weights: [], score: [0, 0], first, turn: first, thrown: 0, frame: 1, frames: [], winner: -1, said: '' };
}

/** The weight a side throws next (each side's four in order). */
export const nextWeight = (s: ShuffleGame) => s.turn * PER_SIDE + Math.floor(s.thrown / 2);
/** Weights the side has left to throw this frame. */
export const leftToThrow = (s: ShuffleGame, side: number) => PER_SIDE - Math.floor((s.thrown + (side === s.first ? 1 : 0)) / 2);

/** Plays a throw onto the board (changed in place). */
export function throwWeight(s: ShuffleGame, sl: Slide, frame?: (t: number) => void): SlideEvents {
  return simulate(s.weights, nextWeight(s), sl, frame);
}

/** After a throw: the dead ones off, the next throw, or (all eight down) the frame scored. */
export function afterThrow(s: ShuffleGame, ev: SlideEvents, names: [string, string]): void {
  const me = s.turn, who = names[me], n = nextWeight(s);
  const mine = s.weights.find((q) => q.n === n);
  // Dead: short of the foul line, or off the board.
  for (const q of s.weights) if (q.on && zoneOf(q.x) === 0) q.on = false;
  s.weights = s.weights.filter((q) => q.on);
  const knocked = ev.fell.filter((k) => sideOf(k) !== me).length;
  const z = mine?.on ? zoneOf(mine.x) : 0;
  s.said = !mine?.on && ev.fell.includes(n) ? `${who}'s weight goes off the end${knocked ? `, taking ${knocked === 1 ? 'one' : knocked} with it` : ''}.`
    : z === 0 ? `${who}'s weight dies short of the line.`
    : knocked ? `${who} knocks ${knocked === 1 ? 'one' : knocked} off${z ? `, and sits in the ${z === 4 ? 'hanger' : z}` : ''}.`
    : z === 4 ? `${who} hangs one over the end!` : `${who} lands in the ${z}.`;
  s.thrown++;
  if (s.thrown < 2 * PER_SIDE) { s.turn = 1 - s.turn; return; }
  // The frame's done: the points to whoever's furthest down.
  const f = frameScore(s.weights);
  s.frames.push(f.side === 0 ? [f.points, 0] : f.side === 1 ? [0, f.points] : [0, 0]);
  if (f.side >= 0 && f.points > 0) {
    s.score[f.side] += f.points;
    s.said = `${names[f.side]} takes the frame for ${f.points}. ${s.score[0]}–${s.score[1]}.`;
    if (s.score[f.side] >= TARGET) { s.winner = f.side; s.said = `${names[f.side]} wins it ${s.score[f.side]}–${s.score[1 - f.side]}!`; return; }
    s.first = f.side;
  } else s.said = `Nobody scores. ${s.score[0]}–${s.score[1]}.`;
}

/** All eight down: the frame's scored and left on the board a moment for everyone to see. */
export const frameDone = (s: ShuffleGame) => s.thrown >= 2 * PER_SIDE;

/** The board cleared for the next frame, its first thrower up. */
export function nextFrame(s: ShuffleGame): void {
  if (s.winner >= 0 || !frameDone(s)) return;
  s.weights = [];
  s.thrown = 0;
  s.turn = s.first;
  s.frame++;
}
