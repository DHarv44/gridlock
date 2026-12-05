// Stepping away from a card table (systems/cardTables.ts): in a poker hand, or a blackjack hand being
// played, your seat (and hand) is held and the table plays on, poker hand to hand. While you're away
// your move has the bar games' turn clock (systems/barClock.ts): run out, and it's played for you
// (poker checks or folds, draws none; blackjack stands); MISSES in a row and you're cashed out. Back at
// the table, sit down and play on. Anywhere else, getting up is leaving.
import { bjAct } from '../../../shared/games/house';
import { options } from '../../../shared/games/poker';
import { gameSeat } from '../../../shared/world/seats';
import type { Player } from '../entities';
import type { World } from '../world';
import { MISSES, TURN_CLOCK } from './barClock';
import { pokerMove } from './cardPoker';
import type { CardSession } from './cardTables';
import { holdSeat, standUp } from './seating';

/** How far you can wander from your seat before you've left the table (mid-hand: stepped away). */
export const REACH = 2.6;

/** A seat worth holding: a poker hand you're in, or a blackjack hand in play (once away, either
 *  stays held between hands too). */
export function holdable(s: CardSession): boolean {
  const t = s.poker?.t, me = t?.seats[0];
  if (t && me) return me.stack > 0 && (!!s.away || (t.street !== 'show' && t.street !== 'idle' && !me.folded && !me.out));
  return s.bj?.phase === 'play' || (!!s.bj && !!s.away);
}

/** It's on you: your poker move, or at blackjack (away) your hand, or the next hand you'd sit out. */
const yourMove = (s: CardSession) => (!!s.poker && s.poker.t.toAct === 0 && s.poker.t.street !== 'show' && s.poker.t.street !== 'idle') || !!s.bj;

/** A blackjack hand still being played is stood out and paid (stepping away mid-hand and then
 *  cashing out, or missing too many, never loses the bet on the table). What happened, or null. */
export function standOut(w: World, pl: Player, s: CardSession): string | null {
  const g = s.bj;
  if (!g || g.phase !== 'play') return null;
  for (let k = 0; k < 8 && g.phase === 'play'; k++) bjAct(g, w.rng, 'stand');
  if (s.bj?.phase !== 'done') return null; // (read afresh: standing moves it on)
  if (g.paid > 0) w.earn(pl, g.paid);
  s.log.push(...g.outcome);
  s.dirty = true;
  return g.outcome.join(' ');
}

/** Seconds left on your move while you're away (none: nothing's on you). */
export function awayLeft(w: World, s: CardSession): number | undefined {
  return s.away && s.clockMine && s.clockAt !== undefined ? Math.max(0, TURN_CLOCK - (w.time - s.clockAt)) : undefined;
}

/** Step away: the seat's held, the clock on your moves. False: nothing to hold (get up instead). */
export function stepAwayCard(w: World, pl: Player, s: CardSession): boolean {
  if (!holdable(s)) return false;
  if (s.away) return true;
  s.away = true; s.missed = 0; s.clockAt = w.time; s.clockMine = yourMove(s);
  const me = w.peds.get(pl.pid);
  if (me?.sitAt && me.sitAt.x === s.spot.at.x && me.sitAt.y === s.spot.at.y) standUp(w, me);
  s.log.push('You step away from the table.');
  w.notify('info', `Your seat's held. Back to the table to play on: miss ${MISSES} turns in a row and you're cashed out.`, pl);
  s.dirty = true;
  return true;
}

/** Back at the table: sat down again (in its chair, if it has one). */
export function comeBackCard(w: World, pl: Player, s: CardSession): void {
  const p = w.peds.get(pl.pid);
  if (!s.away) return;
  if (!p || p.dead || p.vehicle || Math.hypot(p.body.x - s.spot.at.x, p.body.y - s.spot.at.y) > REACH) { w.notify('warn', 'Get closer to the table.', pl); return; }
  s.away = false; s.missed = 0; s.clockAt = undefined;
  const chair = gameSeat(s.spot);
  if (chair && !p.sitAt) { p.sitAt = chair; holdSeat(p); }
  s.log.push('You sit back down.');
  s.dirty = true;
}

/** Once a tick: away, the clock on your move (started again when it comes round to you). Run out,
 *  it's played for you. True when you've missed too many: cash out. */
export function tickAway(w: World, pl: Player, s: CardSession): boolean {
  if (!s.away) return false;
  const mine = yourMove(s);
  // (The clock starting again is sent: the screen counts it down.)
  if (mine !== s.clockMine || s.clockAt === undefined) { s.clockMine = mine; s.clockAt = w.time; s.dirty = true; }
  if (!mine || w.time - s.clockAt < TURN_CLOCK) return false;
  s.clockAt = w.time;
  s.missed = (s.missed ?? 0) + 1;
  if (s.missed >= MISSES) return true;
  // What was played for you, told to you wherever you are (you're not at the table to see it).
  let played = 'you sit out a hand';
  if (s.poker) {
    const t = s.poker.t, kind = t.street === 'draw' ? 'draw' : options(t, 0).canCheck ? 'check' : 'fold';
    pokerMove(w, s.poker, kind === 'draw' ? { kind: 'draw', discard: [] } : { kind });
    played = kind === 'draw' ? 'you stand pat' : kind === 'check' ? 'you check' : 'you fold';
  } else if (s.bj) {
    const out = standOut(w, pl, s);
    if (out) played = `your hand stands: ${out.replace(/\.$/, '')}`;
  }
  s.log.push(`Out of time: ${played} (${s.missed} of ${MISSES}).`);
  w.notify('info', `Out of time at ${s.spot.name}: ${played}. Miss ${MISSES - s.missed} more and you're cashed out.`, pl);
  s.dirty = true;
  return false;
}
