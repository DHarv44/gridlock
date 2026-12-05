// Darts in a bar match (systems/barGames.ts runs the table, barPlay.ts pool, barShuffle.ts
// shuffleboard): one to six at the board, any of the modes (shared games/dartsGame.ts). A player's
// dart, with the scatter their knack leaves on it; a regular's, aimed where the mode says; the turn
// passing on; what each screen is sent. XP for every dart that counted (half, practicing alone).
import { dartsScatter } from '../../../shared/games/barSkill';
import { aimFor, REPLAY_S } from '../../../shared/games/darts';
import { DARTS_RULES, dartsAim, dropOut, newDartsGame, nextTurn, throwDart, turnDone } from '../../../shared/games/dartsGame';
import { formatName, isOneLeg, legStarter, legWon, matchWinner, newTally } from '../../../shared/games/dartsMatch';
import { OPT_NAME } from '../../../shared/games/dartsTypes';
import type { DartsView } from '../../../shared/protocol';
import type { World } from '../world';
import type { BarMatch } from './barPlay';
import { gainSkill, knack, XP } from './barSkill';

const names = (m: BarMatch) => m.sides.map((s) => s.name);
const gauss = (w: World) => (w.rng.next() + w.rng.next() + w.rng.next() + w.rng.next() - 2) * 1.22;
const playerAt = (w: World, m: BarMatch, seat: number) => { const id = m.sides[seat]?.pl; return id === undefined ? undefined : w.players.get(id); };

/** The game, its rules and the match's legs and sets, as the table shows them before and during it. */
export const dartsVariant = (m: BarMatch) => {
  const opts = m.dartsOpts.filter((o) => DARTS_RULES[m.dartsMode].opts.includes(o)).map((o) => OPT_NAME[o]), f = formatName(m.dartsFormat);
  return `${DARTS_RULES[m.dartsMode].name}${opts.length ? ` (${opts.join(', ')})` : ''}${f ? ` · ${f}` : ''}`;
};

/** A fresh match: its first leg, `first` to throw. */
export function newDartsMatch(w: World, m: BarMatch, first: number): void {
  m.dartsTally = newTally(m.sides.length, first);
  m.darts = newDartsGame(m.dartsMode, m.dartsOpts, names(m), first, () => w.rng.next());
}

/** Which leg this is ("Set 2, leg 3"; nothing for a single game). */
function legName(m: BarMatch): string {
  const t = m.dartsTally, f = m.dartsFormat;
  if (!t || isOneLeg(f)) return '';
  const leg = (f.sets > 1 ? t.legs.reduce((a, b) => a + b, 0) : t.legsPlayed) + 1;
  return f.sets > 1 ? `Set ${t.setsPlayed + 1}, leg ${leg}` : `Leg ${leg}`;
}

/** The next leg of the match: whoever's next to throw first; anyone who walked away stays out. */
function nextLeg(w: World, m: BarMatch): void {
  const t = m.dartsTally!, nm = names(m);
  m.darts = newDartsGame(m.dartsMode, m.dartsOpts, nm, legStarter(t, m.dartsFormat, m.sides.length), () => w.rng.next());
  m.sides.forEach((s, i) => { if (s.gone) dropOut(m.darts!, i, nm); });
  t.counted = false;
  m.darts.said = `${legName(m)}. ${m.darts.said}`;
  m.log.push(m.darts.said);
  m.busyUntil = w.time + 1;
}

/** A leg's just been won: counted, and said (the match won, or how it stands). */
function tally(w: World, m: BarMatch): void {
  const s = m.darts!, t = m.dartsTally;
  if (!t || t.counted || s.winner < 0 || isOneLeg(m.dartsFormat)) return;
  const r = legWon(t, m.dartsFormat, s.winner, names(m));
  s.said = `${s.said} ${r.said}`;
  // A moment to take it in before the next leg.
  if (r.won !== 'match') m.busyUntil = Math.max(m.busyUntil, w.time + 2.5);
}

/** Who's won the match (-1: nobody yet; a leg won isn't the match till it's enough legs or sets, but
 *  the last one left at the board takes it). */
export function dartsWinner(m: BarMatch): number {
  const s = m.darts, t = m.dartsTally;
  if (!s || s.winner < 0) return -1;
  if (!t || isOneLeg(m.dartsFormat) || (m.sides.length > 1 && m.sides.filter((x) => !x.gone).length <= 1)) return s.winner;
  return matchWinner(t, m.dartsFormat) >= 0 ? s.winner : -1;
}

/** A player's dart: where they let go (mm), and the scatter on the flight (less, the better they are). */
export function dartsMove(w: World, m: BarMatch, seat: number, msg: { op: string; n?: number; m?: number }): string | null {
  if (msg.op !== 'throw') return null;
  const x = Number(msg.n), y = Number(msg.m), pl = playerAt(w, m, seat);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  const hand = pl ? dartsScatter(knack(pl, 'darts')) : 4;
  dart(w, m, x + gauss(w) * hand, y + gauss(w) * hand);
  return null;
}

function dart(w: World, m: BarMatch, x: number, y: number): void {
  const s = m.darts!, me = s.turn;
  const worth = throwDart(s, x, y, names(m));
  const pl = playerAt(w, m, me);
  if (pl && worth > 0) gainSkill(w, pl, 'darts', (worth / XP.dartPer) * (m.practice ? 0.5 : 1));
  const done = turnDone(s);
  // A big one's replayed on every screen at the table: the next dart waits for it.
  const last = s.darts[s.darts.length - 1], replay = last?.again ? REPLAY_S + 0.3 : 0;
  m.busyUntil = w.time + Math.max(replay + (done ? 1 : 0), done ? 1.8 : 0.35);
  tally(w, m);
  if (done) m.log.push(s.said);
  m.dirty = true;
}

/** Once nothing's going on: the next turn, the next leg, or the regular's dart. True when something
 *  changed. */
export function dartsStep(w: World, m: BarMatch): boolean {
  const s = m.darts!;
  if (s.winner >= 0) {
    if (dartsWinner(m) >= 0) return false;
    nextLeg(w, m);
    return true;
  }
  if (turnDone(s)) {
    nextTurn(s, names(m));
    if (s.winner >= 0) { tally(w, m); m.log.push(s.said); }
    return true;
  }
  const side = m.sides[s.turn];
  if (!side || side.pl !== undefined) return false;
  const t = dartsAim(s, s.turn, side.skill), at = aimFor(t.n, t.mult);
  const spread = 6 + 34 * (1 - side.skill) ** 1.3;
  dart(w, m, at.x + gauss(w) * spread, at.y + gauss(w) * spread);
  if (!turnDone(s) && s.winner < 0) m.busyUntil = Math.max(m.busyUntil, w.time + 1.1);
  return true;
}

/** Out of time (systems/barClock.ts): the turn's darts not thrown go wide, misses, and it passes on. */
export function dartsTimeOut(w: World, m: BarMatch): void {
  const s = m.darts!;
  while (!turnDone(s)) throwDart(s, 0, 1000, names(m));
  tally(w, m);
  m.log.push(s.said);
  m.busyUntil = w.time + 1.8;
  m.dirty = true;
}

/** A player gone from the game mid-way: out of it (the last one left wins). */
export function dartsDrop(m: BarMatch, seat: number): void {
  if (m.darts) dropOut(m.darts, seat, names(m));
}

export function dartsView(m: BarMatch): DartsView {
  const s = m.darts!, R = DARTS_RULES[s.mode], aim = dartsAim(s, s.turn, 0.9), t = m.dartsTally, f = m.dartsFormat;
  return {
    mode: s.mode, name: dartsVariant(m), round: s.round, target: s.winner < 0 ? (s.sudden ? 'Sudden death: the bull' : R.target?.(s) ?? '') : '',
    players: m.sides.map((_, i) => ({ ...R.line(s, i), ...(s.out[i] ? { out: true } : {}), ...(s.marks.length ? { marks: [...s.marks[i]] } : {}) })),
    darts: s.darts.map((d) => [d.x, d.y, d.hit.label, d.again ? 1 : 0]), aim: [aim.n, aim.mult],
    ...(s.bust ? { bust: true } : {}), ...(m.practice ? { practice: true } : {}),
    ...(t && !isOneLeg(f) ? { match: { leg: legName(m), legs: [...t.legs], ...(f.sets > 1 ? { sets: [...t.sets] } : {}) } } : {}),
  };
}
