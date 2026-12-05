// The seats at a bar game (systems/barGames.ts runs the table): a regular called over to play, the
// sides trimmed when someone's gone, the stake taken, and what each player's screen is sent.
import { PEDS, pedWith } from '../../../shared/packs';
import type { BarSeat, TableView } from '../../../shared/protocol';
import { SKILL_MAX, skillLevel } from '../../../shared/games/barSkill';
import { POOL_RULES } from '../../../shared/games/poolGames';
import type { Player } from '../entities';
import { removePed, spawnPed } from '../factory';
import { setTask } from '../ai/tasks';
import type { World } from '../world';
import { type BarGame, type BarMatch, type BarSide, poolView, saidOf, turnOf } from './barPlay';
import { dartsVariant, dartsView } from './barDarts';
import { knack } from './barSkill';
import { shuffleView } from './barShuffle';
import { clockLeft } from './barClock';

/** What a regular's doing at the table, for anyone who looks. */
const DOING: Record<BarGame, string> = { pool: 'Shooting pool', darts: 'Throwing darts', shuffleboard: 'Playing shuffleboard' };
export const isPlayer = (s: BarSide) => s.pl !== undefined;

/** One of the table's regulars comes over (a name not already playing), a shade either side of the
 *  table's skill so they aren't all alike. */
export function callRegular(w: World, m: BarMatch): void {
  const all = m.spec.rivals?.length ? m.spec.rivals : ['Sal'], taken = new Set(m.sides.map((s) => s.name));
  const free = all.filter((n) => !taken.has(n)), names = free.length ? free : all;
  const name = names[Math.floor(w.rng.next() * names.length)];
  const at = m.spot.seats[(m.sides.length - 1) % Math.max(1, m.spot.seats.length)] ?? m.spot.at;
  const a = pedWith('civilian');
  let ped: number | undefined;
  if (a >= 0 && PEDS[a]) {
    const d = spawnPed(w, a, at.x, at.y, at.angle);
    d.persistent = true;
    setTask(d, 'stand');
    d.ai!.post = { x: at.x, y: at.y, angle: at.angle, doing: DOING[m.game] };
    ped = d.id;
  }
  const skill = Math.max(0, Math.min(1, (m.spec.skill ?? 0.5) + (w.rng.next() - 0.5) * 0.2));
  m.sides.push({ ped, name, skill });
}

/** The regulars playing go back to the bar (their peds gone). */
export function regularsGo(w: World, m: BarMatch): void {
  for (const s of m.sides) {
    if (s.ped === undefined) continue;
    const d = w.peds.get(s.ped);
    if (d && !d.dead) removePed(w, d);
    s.ped = undefined;
  }
}

/** Keep only the sides `keep` says (and their wins), the winner followed. */
export function pruneSides(m: BarMatch, keep: (s: BarSide) => boolean): void {
  const won = m.sides[m.winner], wins = m.sides.map((_, i) => m.wins[i] ?? 0);
  m.wins = wins.filter((_, i) => keep(m.sides[i]));
  m.sides = m.sides.filter(keep);
  m.winner = won ? m.sides.indexOf(won) : -1;
  m.again.clear();
}

/** Money out of your pocket, then the bank. */
export function take(pl: Player, amount: number): void {
  const fromCash = Math.min(pl.cash, amount);
  pl.cash -= fromCash;
  pl.bank -= amount - fromCash;
}

/** A side's card on the screen: a player's look and their level at this game; a regular's level from
 *  how good they are (their look the screen makes from their name). */
function seatOf(w: World, s: BarSide, game: BarGame): BarSeat {
  const pl = s.pl === undefined ? undefined : w.players.get(s.pl);
  if (!pl) return { rating: Math.max(1, Math.min(SKILL_MAX, Math.round(1 + s.skill * (SKILL_MAX - 1)))) };
  return { rating: skillLevel(pl.skills[game] ?? 0), ...(pl.look ? { look: pl.look } : {}) };
}

export function barView(w: World, m: BarMatch, you: number): TableView {
  const darts = m.game === 'darts';
  const names = darts ? m.sides.map((s) => `${s.name}${s.gone ? ' (gone)' : ''}`) : [m.sides[0]?.name ?? '', m.sides[1]?.name ?? 'Waiting…'];
  const id = m.sides[you]?.pl, viewer = id === undefined ? undefined : w.players.get(id), clock = clockLeft(w, m);
  return {
    id: m.spot.id, name: m.spot.name, game: m.spec.game, stakes: m.spec.stakes, chips: 0, log: m.log.slice(-30),
    bar: {
      names, you, stake: m.stake, pot: m.pot, waiting: m.waiting, busy: w.time < m.busyUntil, over: m.over, winner: m.winner,
      turn: Math.max(0, turnOf(m)), said: saidOf(m), wins: names.map((_, i) => m.wins[i] ?? 0),
      ...(m.game === 'pool' ? { variant: POOL_RULES[m.variant].name } : {}),
      ...(darts ? { variant: dartsVariant(m), host: m.sides.findIndex(isPlayer) === you, ...(m.practice ? { practice: true } : {}) } : {}),
      ...(viewer ? { knack: knack(viewer, m.game) } : {}),
      seats: m.sides.map((s) => seatOf(w, s, m.game)),
      ...(m.sides.some((s) => s.away) ? { away: m.sides.map((s) => !!s.away) } : {}),
      ...(clock === undefined ? {} : { clock: Math.ceil(clock) }),
    },
    ...(m.pool ? { pool: poolView(m) } : {}),
    ...(m.darts ? { darts: dartsView(m) } : {}),
    ...(m.shuffle ? { shuffle: shuffleView(m) } : {}),
  };
}
