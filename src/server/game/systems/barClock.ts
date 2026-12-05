// Stepping away from a bar match, and the turn clock (systems/barGames.ts runs the table). Mid-match a
// player can walk off and come back: their seat's held and the match goes on without waiting for them.
// Every player's turn has TURN_CLOCK seconds, counted from when nothing's moving (a shot rolling or
// darts on show stop it; it starts again after each one). A turn that runs out is passed over
// (barPlay.ts skipTurn), not the match; MISSES in a row and the match is forfeit. Regulars don't wait.
import type { World } from '../world';
import { type BarMatch, skipTurn, turnOf, winnerOf } from './barPlay';

export const TURN_CLOCK = 60, MISSES = 3;

/** Mid-match, a seat worth holding (practicing on your own, nobody's waiting on you). */
export const holding = (m: BarMatch) => !m.waiting && !m.over && !m.practice;

/** Word to the players at the table that `who` says. */
function tell(w: World, m: BarMatch, text: string, who: (seat: number) => boolean): void {
  m.sides.forEach((s, i) => {
    const pl = s.pl === undefined ? undefined : w.players.get(s.pl);
    if (pl && who(i)) w.notify('info', text, pl);
  });
}

/** Step away: the seat's held, and the clock runs on your turns. False: there's no match to hold
 *  (get up instead). */
export function stepAway(w: World, m: BarMatch, seat: number): boolean {
  const side = m.sides[seat];
  if (!side || !holding(m)) return false;
  if (side.away) return true;
  side.away = true;
  m.log.push(`${side.name} steps away.`);
  tell(w, m, `${side.name} steps away from the ${m.game}. Their turns are on the clock.`, (i) => i !== seat);
  tell(w, m, `Your seat's held. Back to the table to play on: miss ${MISSES} turns in a row and you forfeit.`, (i) => i === seat);
  m.dirty = true;
  return true;
}

/** Back at the table, sat down again. */
export function comeBack(m: BarMatch, seat: number): void {
  const side = m.sides[seat];
  if (!side?.away) return;
  side.away = false; side.missed = 0;
  m.log.push(`${side.name}'s back.`);
  m.dirty = true;
}

/** Seconds left on the turn now (none: no clock running). */
export function clockLeft(w: World, m: BarMatch): number | undefined {
  return m.clockAt === undefined || m.clockTurn !== turnOf(m) ? undefined : Math.max(0, TURN_CLOCK - (w.time - m.clockAt));
}

/** Once a tick, after the moves: the clock on a player's turn started, or run out (the turn passed
 *  over). The seat that's missed too many and forfeits, or -1. */
export function tickClock(w: World, m: BarMatch): number {
  const turn = turnOf(m), side = m.sides[turn];
  if (!holding(m) || side?.pl === undefined || w.time < m.busyUntil || winnerOf(m) >= 0) { m.clockAt = undefined; return -1; }
  if (m.clockAt === undefined || m.clockTurn !== turn) { m.clockTurn = turn; m.clockAt = w.time; m.dirty = true; return -1; }
  if (w.time - m.clockAt < TURN_CLOCK) return -1;
  m.clockAt = undefined;
  side.missed = (side.missed ?? 0) + 1;
  if (side.missed >= MISSES) return turn;
  m.log.push(`${side.name}'s turn is passed over (${side.missed} of ${MISSES}).`);
  tell(w, m, `Out of time: your turn at ${m.game} is passed over.${side.missed === MISSES - 1 ? ' Miss the next and you forfeit.' : ''}`, (i) => i === turn);
  skipTurn(w, m);
  return -1;
}
