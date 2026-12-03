// What every pool game at a bar table shares (games/pool.ts has the table; eightBall.ts and nineBall.ts
// the rules of each, World Standardized as the online pool rooms played them; poolGames.ts lists them):
// whose shot it is, ball in hand, the break, fouls in a row, a win. The server settles each shot with
// the game's afterShot (server systems/barPlay.ts); the regulars try shots out with it (poolAi.ts).
import { type Ball, HEAD_X, placeable, R, type ShotEvents } from './pool';

export type PoolKind = '8ball' | '9ball';
export type Group = 'solids' | 'stripes' | null;
export interface PoolGame {
  kind: PoolKind;
  balls: Ball[];
  /** Whose shot (0 or 1). */
  turn: number;
  /** Eight-ball: each side's kind of ball, once the table's no longer open. */
  groups: [Group, Group];
  /** The next shot's the break; `hand`: the shooter may place the cue ball first ('kitchen': behind
   *  the head string, and the shot has to leave it). */
  breakShot: boolean;
  hand: '' | 'anywhere' | 'kitchen';
  /** Fouls in a row, each side (nine-ball: the third loses the game). */
  fouls: [number, number];
  /** Nine-ball's push out: 'may', this shot may be one; 'choose', the one to shoot next takes the table
   *  as it lies or hands it back. */
  push: '' | 'may' | 'choose';
  /** An illegal break: the table's racked again for the other side to break (barPlay racks it). */
  rerack: boolean;
  /** Who won (-1: still playing). */
  winner: number;
  /** What the last shot did, in words ("Solids for Sal. Shoot again."). */
  said: string;
}

/** What the shooter said with the shot: the pocket called for the 8, a push out. */
export interface Called { pocket?: number; push?: boolean }

export interface PoolRules {
  name: string;
  rack(rand: () => number): Ball[];
  /** The balls the shooter may hit first. */
  legalFirst(s: PoolGame, seat?: number): (n: number) => boolean;
  /** This shot has to call its pocket (the 8). */
  mustCall(s: PoolGame): boolean;
  /** Settles a shot just played (its events, the balls as they lie now); `names` for the words. */
  afterShot(s: PoolGame, ev: ShotEvents, names: [string, string], called?: Called): void;
}

export function newPoolGame(kind: PoolKind, balls: Ball[], first: number): PoolGame {
  return { kind, balls, turn: first, groups: [null, null], breakShot: true, hand: 'kitchen', fouls: [0, 0], push: '', rerack: false, winner: -1, said: '' };
}

/** The balls as they were before the shot (the ones it pocketed back on). */
export const before = (s: PoolGame, ev: ShotEvents): PoolGame => ({ ...s, balls: s.balls.map((b) => ({ ...b, on: b.on || ev.potted.includes(b.n) })) });
/** A legal break: a ball pocketed, or four object balls driven to a cushion. */
export const legalBreak = (ev: ShotEvents) => ev.potted.some((n) => n !== 0) || ev.railed.length >= 4;
/** Shot from the kitchen at a ball still behind the head string, without crossing it first. */
export const stayedHome = (hand: PoolGame['hand'], ev: ShotEvents) => hand === 'kitchen' && ev.first >= 0 && ev.cueReach < HEAD_X - 2 * R;
/** An object ball off the table. */
export const offTable = (ev: ShotEvents) => ev.potted.some((n, i) => n !== 0 && ev.pockets[i] < 0);
/** "the 3", "2 balls". */
export const count = (ns: number[]) => (ns.length > 1 ? `${ns.length} balls` : `the ${ns[0]}`);

/** A ball back on the table at (x, y), or the nearest clear spot behind it along the table. */
export function respot(s: PoolGame, n: number, x: number, y: number): void {
  const b = s.balls.find((q) => q.n === n);
  if (!b) return;
  b.on = false;
  for (let k = 0; k < 40; k++) {
    const tx = x + (n === 0 ? -1 : 1) * k * 2.1 * R;
    if (placeable(s.balls.filter((q) => q.n !== n), tx, y, false)) { b.x = tx; b.y = y; b.on = true; return; }
  }
  b.x = x; b.y = y; b.on = true;
}
