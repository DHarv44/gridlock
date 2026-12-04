// The shapes shared by the darts game engine (dartsGame.ts) and its modes (dartsModes.ts): one game
// at a board, one to six players taking turns of three darts.
import type { Hit } from './darts';

export type DartsMode = '501' | '301' | 'cricket' | 'baseball' | 'killer' | 'clock' | 'shanghai' | 'halveit';
/** The rules you can switch on or off when you step up (each mode offers its own). */
export type DartsOpt = 'doubleIn' | 'doubleOut' | 'cutThroat' | 'skip' | 'long' | 'fiveLives';
export const DARTS_OPTS: DartsOpt[] = ['doubleIn', 'doubleOut', 'cutThroat', 'skip', 'long', 'fiveLives'];
export const OPT_NAME: Record<DartsOpt, string> = {
  doubleIn: 'Double in', doubleOut: 'Double out', cutThroat: 'Cut-throat', skip: 'Doubles and triples skip ahead', long: 'All 20 rounds', fiveLives: 'Five lives',
};

export interface DartsGame {
  mode: DartsMode; opts: DartsOpt[];
  /** Players, who threw first, whose turn it is, the round (1 on). */
  n: number; first: number; turn: number; round: number;
  /** This turn's darts; `again`: shown again in the slow replay. */
  darts: { x: number; y: number; hit: Hit; again: boolean }[];
  /** The turn's over early: a bust (its score back as it was), or ended (out of the game, say). */
  bust: boolean; ended: boolean;
  /** Each player's score: what's left (x01), points (cricket, shanghai, halve-it), runs (baseball),
   *  lives (killer), how far round (the clock). `from`: the thrower's at the start of the turn. */
  score: number[]; from: number;
  /** Cricket: each player's marks on 20 down to 15 and the bull. */
  marks: number[][];
  /** Killer: each player's number. */
  num: number[];
  /** Out of the game (killer: no lives left; walked away). */
  out: boolean[];
  /** x01: on (doubled in); killer: a killer. */
  flag: boolean[];
  /** Tied at the end of the rounds: these play on, a round at a time, on the bull. */
  sudden: number[] | null;
  winner: number; said: string;
}

export interface DartsRules {
  name: string;
  /** The fewest players it can be played by. */
  min: number;
  /** The switches it offers, and which are on unless you change them. */
  opts: DartsOpt[]; defaults: DartsOpt[];
  /** Played in legs and sets (games/dartsMatch.ts): a race to a finish, as the pros play it. */
  legs?: true;
  /** How many rounds (none: until someone wins). After them, the highest score wins. */
  rounds?: (g: DartsGame) => number;
  /** Which darts get the slow replay (besides the winner): a bull, triple or double that counted (the
   *  default), or only one that puts a player out (killer, where doubles are every dart). */
  replay?: 'knockout';
  /** Sets the scores up; the opening line. */
  start(g: DartsGame, names: string[], rand: () => number): string;
  /** A dart lands: the game moves on. What it was worth (XP; 0, it did nothing). */
  dart(g: DartsGame, hit: Hit, names: string[]): number;
  /** The turn's done (three darts, or over early). */
  turnEnd?(g: DartsGame, names: string[]): void;
  /** Where a player aims now. */
  aim(g: DartsGame, me: number, skill: number): { n: number; mult: number };
  /** What everyone's aiming at this round, when it's the same for all ("Inning 4: the 4s"). */
  target?(g: DartsGame): string;
  /** A player's line on the scoreboard: the score as shown, and a note under it. */
  line(g: DartsGame, i: number): { score: string; note?: string };
}

export const has = (g: DartsGame, o: DartsOpt) => g.opts.includes(o);
/** The number a dart's in (25 for either bull; 0 a miss). */
export const numOf = (h: Hit) => (h.mult === 0 ? 0 : h.label === 'Bull' || h.label === '25' ? 25 : h.score / h.mult);
/** How a bull counts: the outer 1, the bullseye 2. */
export const bullMarks = (h: Hit) => (h.label === 'Bull' ? 2 : h.label === '25' ? 1 : 0);
export const plural = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
