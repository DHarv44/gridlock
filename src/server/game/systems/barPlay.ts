// The play of a bar match (systems/barGames.ts runs the table): a fresh game, a player's move (a pool
// shot or placing the cue ball, a dart), the regular's turn, and what each player's screen is sent.
import { aimFor, type Darts301, newDarts, nextTurn, REPLAY_S, shownAgain, target, throwDart, turnDone } from '../../../shared/games/darts';
import { placeable, rack, simulate, strike } from '../../../shared/games/pool';
import { aiPlace, aiShot } from '../../../shared/games/poolAi';
import { afterShot, type EightBall, newEightBall } from '../../../shared/games/poolRules';
import type { TableSpec } from '../../../shared/packs/types';
import type { DartsView, PoolView } from '../../../shared/protocol';
import type { TableSpot } from '../../../shared/world/tables';
import type { World } from '../world';

/** A side of the table: a player, or a regular (their ped across the table, how good they are). */
export interface BarSide { pl?: number; ped?: number; name: string; skill: number }
export interface BarMatch {
  spot: TableSpot; spec: TableSpec; game: 'pool' | 'darts';
  sides: BarSide[];
  stake: number; pot: number; wins: [number, number];
  waiting: boolean; over: boolean; winner: number;
  pool?: EightBall; darts?: Darts301;
  shot: PoolView['shot']; shotId: number;
  /** Nothing more until then (a shot rolling, darts on show, the regular thinking). */
  busyUntil: number;
  dirty: boolean;
  log: string[];
  /** Who's said yes to another game. */
  again: Set<number>;
}

/** How far a player's dart lands from where they let it go (mm, one standard deviation): the sway
 *  you timed your throw against is the hard part. */
const HAND = 4;

const names = (m: BarMatch): [string, string] => [m.sides[0]?.name ?? '', m.sides[1]?.name ?? ''];
const gauss = (w: World) => (w.rng.next() + w.rng.next() + w.rng.next() + w.rng.next() - 2) * 1.22;

export function newGame(w: World, m: BarMatch, first: number): void {
  m.shot = null;
  if (m.game === 'pool') { m.pool = newEightBall(rack(() => w.rng.next()), first); m.pool.said = `${m.sides[first].name} to break.`; }
  else { m.darts = newDarts(first); m.darts.said = `${m.sides[first].name} to throw first.`; }
}

/** A player's move; an error to show, or null. */
export function playerMove(w: World, m: BarMatch, seat: number, msg: { op: string; n?: number; m?: number; k?: number[] }): string | null {
  if (m.waiting || m.over) return null;
  const turn = m.pool?.turn ?? m.darts?.turn ?? -1;
  if (turn !== seat) return 'Not your turn.';
  if (w.time < m.busyUntil) return null;
  if (m.pool) {
    const s = m.pool;
    if (msg.op === 'place') {
      if (!s.hand) return null;
      const x = Number(msg.n) / 1000, y = Number(msg.m) / 1000, cue = s.balls.find((b) => b.n === 0)!;
      if (!Number.isFinite(x) || !Number.isFinite(y) || !placeable(s.balls, x, y, s.hand === 'kitchen')) return s.hand === 'kitchen' ? 'Behind the line, clear of the balls.' : 'It won\'t fit there.';
      cue.x = x; cue.y = y; cue.on = true;
      m.dirty = true;
      return null;
    }
    if (msg.op !== 'shot') return null;
    const angle = Number(msg.n) / 10000, power = Number(msg.m) / 1000, spin = Number(msg.k?.[0] ?? 0) / 100;
    if (![angle, power, spin].every(Number.isFinite)) return null;
    shoot(w, m, angle, power, spin);
    return null;
  }
  if (m.darts && msg.op === 'throw') {
    const x = Number(msg.n), y = Number(msg.m);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
    dart(w, m, x + gauss(w) * HAND, y + gauss(w) * HAND);
  }
  return null;
}

/** A shot played out: the balls as they end up, the rules applied, the shot kept for the replay. */
function shoot(w: World, m: BarMatch, angle: number, power: number, spin: number): void {
  const s = m.pool!;
  const st = strike(angle, power, spin);
  const before = s.balls.map((b): [number, number, number, number] => [b.n, b.x, b.y, b.on ? 1 : 0]);
  const ev = simulate(s.balls, st);
  afterShot(s, ev, names(m));
  m.shot = { id: ++m.shotId, before, vx: st.vx, vy: st.vy, spin: st.spin };
  m.log.push(s.said);
  m.busyUntil = w.time + ev.time + 0.5;
  m.dirty = true;
}

function dart(w: World, m: BarMatch, x: number, y: number): void {
  const s = m.darts!;
  throwDart(s, x, y, names(m));
  const done = turnDone(s) || s.winner >= 0;
  if (done) m.log.push(s.said);
  // A big one's replayed on every screen at the table: the next dart waits for it.
  const last = s.darts[s.darts.length - 1], replay = last && shownAgain(last.hit.label) ? REPLAY_S + 0.3 : 0;
  m.busyUntil = w.time + Math.max(replay + (done ? 1 : 0), done ? 1.8 : 0.35);
  m.dirty = true;
}

/** Once nothing's going on: the next darts turn, or the regular's move. True when something changed. */
export function stepAi(w: World, m: BarMatch): boolean {
  if (m.darts && turnDone(m.darts) && m.darts.winner < 0) { nextTurn(m.darts); m.darts.said = `${m.sides[m.darts.turn].name} to throw.`; return true; }
  const turn = m.pool?.turn ?? m.darts?.turn ?? 0, side = m.sides[turn];
  if (!side || side.pl !== undefined) return false;
  if (m.pool) {
    const s = m.pool;
    if (s.hand) {
      const at = aiPlace(s, () => w.rng.next()), cue = s.balls.find((b) => b.n === 0)!;
      cue.x = at.x; cue.y = at.y; cue.on = true; s.hand = '';
      m.busyUntil = w.time + 1.2;
      return true;
    }
    const plan = aiShot(s, side.skill, () => w.rng.next());
    shoot(w, m, plan.angle, plan.power, plan.spin);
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
  return { balls: s.balls.filter((b) => b.on).map((b) => [b.n, b.x, b.y]), groups: [...s.groups] as PoolView['groups'], hand: s.hand, breakShot: s.breakShot, shot: m.shot };
}

export function dartsView(m: BarMatch): DartsView {
  const s = m.darts!;
  return { left: [...s.left] as [number, number], darts: s.darts.map((d) => [d.x, d.y, d.hit.label]), from: s.from, ...(s.bust ? { bust: true } : {}) };
}
