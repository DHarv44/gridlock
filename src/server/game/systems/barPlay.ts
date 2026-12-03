// The play of a bar match (systems/barGames.ts runs the table): a fresh game, a player's move (a pool
// shot, placing the cue ball, taking or handing back a push out; a dart; shuffleboard's in
// barShuffle.ts), the regular's turn, and what each player's screen is sent.
import { aimFor, type Darts301, newDarts, nextTurn, REPLAY_S, shownAgain, target, throwDart, turnDone } from '../../../shared/games/darts';
import { placeable, POCKETS, simulate, strike } from '../../../shared/games/pool';
import { aiPlace, aiShot, aiTakes } from '../../../shared/games/poolAi';
import { newPool, POOL_RULES } from '../../../shared/games/poolGames';
import type { Called, PoolGame, PoolKind } from '../../../shared/games/poolRules';
import { choosePush } from '../../../shared/games/nineBall';
import type { TableSpec } from '../../../shared/packs/types';
import type { DartsView, PoolView, ShuffleView } from '../../../shared/protocol';
import type { TableSpot } from '../../../shared/world/tables';
import type { World } from '../world';
import type { ShuffleGame } from '../../../shared/games/shuffleRules';
import { dartsScatter, poolSpin } from '../../../shared/games/barSkill';
import { gainSkill, knack, XP } from './barSkill';
import { newShuffleGame, shuffleMove, shuffleStep } from './barShuffle';

export type BarGame = 'pool' | 'darts' | 'shuffleboard';
/** A side of the table: a player, or a regular (their ped across the table, how good they are). */
export interface BarSide { pl?: number; ped?: number; name: string; skill: number }
export interface BarMatch {
  spot: TableSpot; spec: TableSpec; game: BarGame;
  /** Pool: which game the one who sat down first chose. */
  variant: PoolKind;
  sides: BarSide[];
  stake: number; pot: number; wins: [number, number];
  waiting: boolean; over: boolean; winner: number;
  pool?: PoolGame; darts?: Darts301; shuffle?: ShuffleGame;
  shot: PoolView['shot']; slide?: ShuffleView['slide']; shotId: number;
  /** Shuffleboard: the weight in the thrower's hand, where it is (metres). */
  hand?: [number, number] | null;
  /** Nothing more until then (a shot rolling, darts on show, the regular thinking). */
  busyUntil: number;
  /** The regular's put the cue ball down (ball in hand) and shoots next. */
  aiPlaced?: boolean;
  dirty: boolean;
  log: string[];
  /** Who's said yes to another game. */
  again: Set<number>;
}

const names = (m: BarMatch): [string, string] => [m.sides[0]?.name ?? '', m.sides[1]?.name ?? ''];
/** The player on this side (a regular: none). */
const playerAt = (w: World, m: BarMatch, seat: number) => { const id = m.sides[seat]?.pl; return id === undefined ? undefined : w.players.get(id); };
const gauss = (w: World) => (w.rng.next() + w.rng.next() + w.rng.next() + w.rng.next() - 2) * 1.22;

export function newGame(w: World, m: BarMatch, first: number): void {
  m.shot = null;
  m.aiPlaced = false;
  if (m.game === 'pool') { m.pool = newPool(m.variant, () => w.rng.next(), first); m.pool.said = `${POOL_RULES[m.variant].name}. ${m.sides[first].name} to break.`; }
  else if (m.game === 'shuffleboard') newShuffleGame(m, first);
  else { m.darts = newDarts(first); m.darts.said = `${m.sides[first].name} to throw first.`; }
}

/** Whose turn it is, what was last said, who's won (-1: nobody yet), whichever the game. */
export const turnOf = (m: BarMatch) => m.pool?.turn ?? m.darts?.turn ?? m.shuffle?.turn ?? -1;
export const saidOf = (m: BarMatch) => m.pool?.said ?? m.darts?.said ?? m.shuffle?.said ?? '';
export const winnerOf = (m: BarMatch) => m.pool?.winner ?? m.darts?.winner ?? m.shuffle?.winner ?? -1;

type Move = { op: string; n?: number; m?: number; k?: number[] };

/** A player's move; an error to show, or null. */
export function playerMove(w: World, m: BarMatch, seat: number, msg: Move): string | null {
  if (m.waiting || m.over) return null;
  if (turnOf(m) !== seat) return 'Not your turn.';
  if (w.time < m.busyUntil) return null;
  if (m.pool) return poolMove(w, m, seat, msg);
  if (m.shuffle) return shuffleMove(w, m, seat, msg);
  if (m.darts && msg.op === 'throw') {
    // Where you let go, and the scatter on the flight (less, the better you are).
    const x = Number(msg.n), y = Number(msg.m), pl = playerAt(w, m, seat);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    const hand = pl ? dartsScatter(knack(pl, 'darts')) : 4;
    dart(w, m, x + gauss(w) * hand, y + gauss(w) * hand);
  }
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
  // No further off centre than your skill (and cue) lets you strike it.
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

function dart(w: World, m: BarMatch, x: number, y: number): void {
  const s = m.darts!, me = s.turn;
  throwDart(s, x, y, names(m));
  // The points it scored (and a checkout): XP at darts.
  const pl = playerAt(w, m, me), hit = s.darts[s.darts.length - 1]?.hit;
  if (pl && hit) gainSkill(w, pl, 'darts', hit.score / XP.dartPer + (s.winner === me ? XP.checkout : 0));
  const done = turnDone(s) || s.winner >= 0;
  if (done) m.log.push(s.said);
  // A big one's replayed on every screen at the table: the next dart waits for it.
  const last = s.darts[s.darts.length - 1], replay = last && shownAgain(last.hit.label) ? REPLAY_S + 0.3 : 0;
  m.busyUntil = w.time + Math.max(replay + (done ? 1 : 0), done ? 1.8 : 0.35);
  m.dirty = true;
}

/** Once nothing's going on: the next darts turn, or the regular's move. True when something changed. */
export function stepAi(w: World, m: BarMatch): boolean {
  if (m.shuffle) return shuffleStep(w, m);
  if (m.darts && turnDone(m.darts) && m.darts.winner < 0) { nextTurn(m.darts); m.darts.said = `${m.sides[m.darts.turn].name} to throw.`; return true; }
  const turn = m.pool?.turn ?? m.darts?.turn ?? 0, side = m.sides[turn];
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
  if (m.darts) {
    const t = target(m.darts.left[turn]), at = aimFor(t.n, t.mult);
    const spread = 6 + 34 * (1 - side.skill) ** 1.3;
    dart(w, m, at.x + gauss(w) * spread, at.y + gauss(w) * spread);
    if (!turnDone(m.darts) && m.darts.winner < 0) m.busyUntil = Math.max(m.busyUntil, w.time + 1.1);
    return true;
  }
  return false;
}

export function poolView(m: BarMatch): PoolView {
  const s = m.pool!;
  return {
    kind: s.kind, balls: s.balls.filter((b) => b.on).map((b) => [b.n, b.x, b.y]), groups: [...s.groups] as PoolView['groups'],
    hand: s.hand, breakShot: s.breakShot, call: POOL_RULES[s.kind].mustCall(s), push: s.push, fouls: [...s.fouls] as [number, number], shot: m.shot,
  };
}

export function dartsView(m: BarMatch): DartsView {
  const s = m.darts!;
  return { left: [...s.left] as [number, number], darts: s.darts.map((d) => [d.x, d.y, d.hit.label]), from: s.from, ...(s.bust ? { bust: true } : {}) };
}
