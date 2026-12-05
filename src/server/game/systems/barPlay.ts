// The play of a bar match (systems/barGames.ts runs the table): a fresh game, a player's move (a pool
// shot, placing the cue ball, taking or handing back a push out; darts are in barDarts.ts,
// shuffleboard in barShuffle.ts), the regular's turn, a turn out of time passed over, and what each
// player's screen is sent.
import type { DartsFormat, DartsTally } from '../../../shared/games/dartsMatch';
import type { DartsGame, DartsMode, DartsOpt } from '../../../shared/games/dartsTypes';
import { placeable, POCKETS, simulate, strike } from '../../../shared/games/pool';
import { aiPlace, aiShot, aiTakes } from '../../../shared/games/poolAi';
import { newPool, POOL_RULES } from '../../../shared/games/poolGames';
import type { Called, PoolGame, PoolKind } from '../../../shared/games/poolRules';
import { choosePush } from '../../../shared/games/nineBall';
import type { TableSpec } from '../../../shared/packs/types';
import type { PoolView, ShuffleView } from '../../../shared/protocol';
import type { TableSpot } from '../../../shared/world/tables';
import type { World } from '../world';
import type { ShuffleGame } from '../../../shared/games/shuffleRules';
import { poolSpin } from '../../../shared/games/barSkill';
import { gainSkill, knack, XP } from './barSkill';
import { dartsMove, dartsStep, dartsTimeOut, dartsWinner, newDartsMatch } from './barDarts';
import { newShuffleGame, shuffleMove, shuffleStep, shuffleTimeOut } from './barShuffle';

export type BarGame = 'pool' | 'darts' | 'shuffleboard';
/** A side of the table: a player, or a regular (their ped across the table, how good they are);
 *  `gone`: out of the game (darts: the game going on without them); `away`: stepped away mid-match,
 *  their seat held; `missed`: turns in a row their clock ran out on (systems/barClock.ts). */
export interface BarSide { pl?: number; ped?: number; name: string; skill: number; gone?: boolean; away?: boolean; missed?: number }
export interface BarMatch {
  spot: TableSpot; spec: TableSpec; game: BarGame;
  /** Pool: which game the one who sat down first chose. Darts: the mode, its rules, the match's legs
   *  and sets (games/dartsMatch.ts) and how it stands. */
  variant: PoolKind; dartsMode: DartsMode; dartsOpts: DartsOpt[]; dartsFormat: DartsFormat; dartsTally?: DartsTally;
  sides: BarSide[];
  /** Games won, by side. */
  stake: number; pot: number; wins: number[];
  waiting: boolean; over: boolean; winner: number;
  /** Darts on your own: for nothing. */
  practice?: boolean;
  pool?: PoolGame; darts?: DartsGame; shuffle?: ShuffleGame;
  shot: PoolView['shot']; slide?: ShuffleView['slide']; shotId: number;
  /** Shuffleboard: the weight in the thrower's hand, where it is (meters). */
  hand?: [number, number] | null;
  /** Nothing more until then (a shot rolling, darts on show, the regular thinking). */
  busyUntil: number;
  /** The regular's put the cue ball down (ball in hand) and shoots next. */
  aiPlaced?: boolean;
  dirty: boolean;
  log: string[];
  /** Who's said yes to another game. */
  again: Set<number>;
  /** The turn clock (systems/barClock.ts): whose turn it's running for, and since when (world time). */
  clockTurn?: number; clockAt?: number;
}

const names = (m: BarMatch): [string, string] => [m.sides[0]?.name ?? '', m.sides[1]?.name ?? ''];
/** The player on this side (a regular: none). */
const playerAt = (w: World, m: BarMatch, seat: number) => { const id = m.sides[seat]?.pl; return id === undefined ? undefined : w.players.get(id); };

export function newGame(w: World, m: BarMatch, first: number): void {
  m.shot = null;
  m.aiPlaced = false;
  if (m.game === 'pool') { m.pool = newPool(m.variant, () => w.rng.next(), first); m.pool.said = `${POOL_RULES[m.variant].name}. ${m.sides[first].name} to break.`; }
  else if (m.game === 'shuffleboard') newShuffleGame(m, first);
  else newDartsMatch(w, m, first);
}

/** Whose turn it is, what was last said, who's won (-1: nobody yet; darts: the match, not a leg),
 *  whichever the game. */
export const turnOf = (m: BarMatch) => m.pool?.turn ?? m.darts?.turn ?? m.shuffle?.turn ?? -1;
export const saidOf = (m: BarMatch) => m.pool?.said ?? m.darts?.said ?? m.shuffle?.said ?? '';
export const winnerOf = (m: BarMatch) => m.pool?.winner ?? (m.darts ? dartsWinner(m) : m.shuffle?.winner) ?? -1;

type Move = { op: string; n?: number; m?: number; k?: number[] };

/** A player's move; an error to show, or null. */
export function playerMove(w: World, m: BarMatch, seat: number, msg: Move): string | null {
  if (m.waiting || m.over) return null;
  if (turnOf(m) !== seat) return 'Not your turn.';
  if (w.time < m.busyUntil) return null;
  if (m.pool) return poolMove(w, m, seat, msg);
  if (m.shuffle) return shuffleMove(w, m, seat, msg);
  if (m.darts) return dartsMove(w, m, seat, msg);
  return null;
}

function poolMove(w: World, m: BarMatch, seat: number, msg: Move): string | null {
  const s = m.pool!;
  if (msg.op === 'take') { choosePush(s, Number(msg.n) === 1, names(m)); m.log.push(s.said); m.dirty = true; return null; }
  if (s.push === 'choose') return 'Take the shot or hand it back.';
  if (msg.op === 'place') {
    if (!s.hand) return null;
    const x = Number(msg.n) / 1000, y = Number(msg.m) / 1000, cue = s.balls.find((b) => b.n === 0)!;
    if (!Number.isFinite(x) || !Number.isFinite(y) || !placeable(s.balls, x, y, s.hand === 'kitchen')) return s.hand === 'kitchen' ? 'Behind the line, clear of the balls.' : 'It won\'t fit there.';
    cue.x = x; cue.y = y; cue.on = true;
    m.dirty = true;
    return null;
  }
  if (msg.op !== 'shot') return null;
  const k = msg.k ?? [];
  const angle = Number(msg.n) / 10000, power = Number(msg.m) / 1000;
  let spin = Number(k[0] ?? 0) / 100, side = Number(k[1] ?? 0) / 100;
  if (![angle, power, spin, side].every(Number.isFinite)) return null;
  // No further off center than your skill (and cue) lets you strike it.
  const pl = playerAt(w, m, seat), most = pl ? poolSpin(knack(pl, 'pool')) : 1, off = Math.hypot(spin, side);
  if (off > most) { spin *= most / off; side *= most / off; }
  const pocket = Math.round(Number(k[2] ?? -1));
  const mustCall = POOL_RULES[s.kind].mustCall(s);
  if (mustCall && !(pocket >= 0 && pocket < POCKETS.length)) return 'Call a pocket for the 8.';
  shoot(w, m, angle, power, spin, side, { pocket: mustCall ? pocket : undefined, push: Number(k[3]) === 1 });
  return null;
}

/** A shot played out: the balls as they end up, the rules applied, the shot kept for the replay. */
function shoot(w: World, m: BarMatch, angle: number, power: number, spin: number, side: number, called: Called): void {
  const s = m.pool!;
  const st = strike(angle, power, spin, side);
  const before = s.balls.map((b): [number, number, number, number] => [b.n, b.x, b.y, b.on ? 1 : 0]);
  const ev = simulate(s.balls, st);
  const me = s.turn;
  POOL_RULES[s.kind].afterShot(s, ev, names(m), called);
  // Balls down on a shot that keeps the table (or wins it): XP at pool.
  const pl = playerAt(w, m, me), down = ev.potted.filter((n) => n !== 0).length;
  if (pl && down && (s.winner === me || (s.winner < 0 && s.turn === me && !s.hand))) gainSkill(w, pl, 'pool', down * XP.ball);
  // An illegal break: racked again for the other side (the shot's replayed first).
  if (s.rerack) { s.balls = POOL_RULES[s.kind].rack(() => w.rng.next()); s.rerack = false; }
  m.shot = { id: ++m.shotId, before, vx: st.vx, vy: st.vy, spin: st.spin, side: st.side };
  m.log.push(s.said);
  m.aiPlaced = false;
  m.busyUntil = w.time + ev.time + 0.5;
  m.dirty = true;
}

/** Once nothing's going on: the regular's move (darts and shuffleboard: the next turn too). True
 *  when something changed. */
export function stepAi(w: World, m: BarMatch): boolean {
  if (m.shuffle) return shuffleStep(w, m);
  if (m.darts) return dartsStep(w, m);
  const turn = m.pool?.turn ?? 0, side = m.sides[turn];
  if (!side || side.pl !== undefined) return false;
  if (m.pool) {
    const s = m.pool;
    if (s.push === 'choose') { choosePush(s, aiTakes(s), names(m)); m.log.push(s.said); m.busyUntil = w.time + 1.2; return true; }
    if (s.hand && !m.aiPlaced) {
      const at = aiPlace(s, () => w.rng.next()), cue = s.balls.find((b) => b.n === 0)!;
      cue.x = at.x; cue.y = at.y; cue.on = true; m.aiPlaced = true;
      m.busyUntil = w.time + 1.2;
      return true;
    }
    const plan = aiShot(s, side.skill, () => w.rng.next());
    shoot(w, m, plan.angle, plan.power, plan.spin, plan.side, { pocket: POOL_RULES[s.kind].mustCall(s) ? plan.pocket : undefined });
    m.busyUntil += 0.8;
    return true;
  }
  return false;
}

/** A turn out of time (systems/barClock.ts) is passed over, not lost: pool hands the table on as it
 *  lies (ball in hand if the cue ball's down; the break, if it was one), darts throws the turn's darts
 *  wide, shuffleboard lets the weight go dead short of the line. */
export function skipTurn(w: World, m: BarMatch): void {
  if (m.darts) { dartsTimeOut(w, m); return; }
  if (m.shuffle) { shuffleTimeOut(w, m); return; }
  const s = m.pool;
  if (!s) return;
  const nm = names(m), cue = s.balls.find((b) => b.n === 0)!;
  if (s.push === 'choose') choosePush(s, false, nm);
  else {
    s.turn = 1 - s.turn; s.push = '';
    if (!cue.on) s.hand = s.breakShot ? 'kitchen' : 'anywhere';
    else if (!s.breakShot) s.hand = '';
    s.said = `${nm[1 - s.turn]}'s out of time. ${nm[s.turn]} to ${s.breakShot ? 'break' : 'shoot'}.`;
  }
  m.aiPlaced = false;
  m.dirty = true;
}

export function poolView(m: BarMatch): PoolView {
  const s = m.pool!;
  return {
    kind: s.kind, balls: s.balls.filter((b) => b.on).map((b) => [b.n, b.x, b.y]), groups: [...s.groups] as PoolView['groups'],
    hand: s.hand, breakShot: s.breakShot, call: POOL_RULES[s.kind].mustCall(s), push: s.push, fouls: [...s.fouls] as [number, number], shot: m.shot,
  };
}
