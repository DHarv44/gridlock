// A game of darts at one board, any of the modes (dartsTypes.ts DartsRules; dartsCount.ts,
// dartsCricket.ts, dartsRounds.ts, dartsKiller.ts): one to six players in turn, three darts a turn;
// the turn passes after the third (or a bust, or a player out); a round's done when it comes back
// round to whoever threw first. Modes with a set number of rounds end after the last: the highest
// score wins, and if it's level at the top those players play on, a round at a time, on the bull.
// Shared by the server (which plays it) and the tests.
import { hitAt, shownAgain } from './darts';
import { clock, x01 } from './dartsCount';
import { cricket } from './dartsCricket';
import { killer } from './dartsKiller';
import { baseball, halveit, shanghai } from './dartsRounds';
import type { DartsGame, DartsMode, DartsOpt, DartsRules } from './dartsTypes';

export const DARTS_RULES: Record<DartsMode, DartsRules> = {
  '501': x01(501, ['doubleOut']), '301': x01(301, ['doubleIn', 'doubleOut']),
  cricket, baseball, killer, clock, shanghai, halveit,
};
/** In the order the board offers them. */
export const DARTS_MODES: DartsMode[] = ['501', '301', 'cricket', 'killer', 'baseball', 'clock', 'shanghai', 'halveit'];
export const isDartsMode = (s: unknown): s is DartsMode => typeof s === 'string' && s in DARTS_RULES;
export const MAX_DARTS_PLAYERS = 6;

export function newDartsGame(mode: DartsMode, opts: DartsOpt[], names: string[], first: number, rand: () => number): DartsGame {
  const R = DARTS_RULES[mode], n = names.length;
  const g: DartsGame = {
    mode, opts: opts.filter((o) => R.opts.includes(o)), n, first, turn: first, round: 1, darts: [], bust: false, ended: false,
    score: Array(n).fill(0), from: 0, marks: [], num: [], out: Array(n).fill(false), flag: Array(n).fill(false), sudden: null, winner: -1, said: '',
  };
  const open = R.start(g, names, rand);
  g.from = g.score[first];
  g.said = `${open} ${names[first]} to throw first.${R.target ? ` ${R.target(g)}.` : ''}`;
  return g;
}

/** The turn's over: three darts thrown, a bust, out of the game, or won. */
export const turnDone = (g: DartsGame) => g.darts.length >= 3 || g.bust || g.ended || g.winner >= 0;

/** A dart lands at (x, y) mm. What it was worth (XP). */
export function throwDart(g: DartsGame, x: number, y: number, names: string[]): number {
  if (turnDone(g)) return 0;
  const hit = hitAt(x, y), R = DARTS_RULES[g.mode], outs = g.out.filter(Boolean).length;
  const d = { x, y, hit, again: false };
  g.darts.push(d);
  const worth = R.dart(g, hit, names);
  // The slow replay only when the dart mattered to this game: the winner, or (by the mode) a knockout
  // or a bull, treble or double that counted (not one on a dead number, a bust, or not yet on).
  d.again = g.winner >= 0 || (R.replay === 'knockout' ? g.out.filter(Boolean).length > outs : shownAgain(hit.label) && worth > 0);
  if (g.winner < 0 && turnDone(g) && !g.bust && !g.ended) R.turnEnd?.(g, names);
  return worth;
}

const playing = (g: DartsGame, i: number) => !g.out[i] && (!g.sudden || g.sudden.includes(i));

/** After the turn (shown for a moment): the next player, a new round, or (the rounds done) the result. */
export function nextTurn(g: DartsGame, names: string[]): void {
  if (g.winner >= 0) return;
  const R = DARTS_RULES[g.mode], pos = (i: number) => (i - g.first + g.n) % g.n;
  let next = -1;
  for (let k = 1; k <= g.n && next < 0; k++) if (playing(g, (g.turn + k) % g.n)) next = (g.turn + k) % g.n;
  if (next < 0) next = g.turn;
  let said = '';
  if (pos(next) <= pos(g.turn)) {
    g.round++;
    const rounds = R.rounds?.(g) ?? 0;
    if (rounds && g.round > rounds) {
      // The rounds are done: the highest score wins; level at the top, they play on.
      const in_ = Array.from({ length: g.n }, (_, i) => i).filter((i) => playing(g, i));
      const top = Math.max(...in_.map((i) => g.score[i])), lead = in_.filter((i) => g.score[i] === top);
      if (lead.length === 1) { g.winner = lead[0]; g.said = `${names[lead[0]]} wins with ${top}!`; return; }
      g.sudden = lead;
      said = `${lead.map((i) => names[i]).join(' and ')} level on ${top}. `;
      next = lead.reduce((a, b) => (pos(b) < pos(a) ? b : a));
    }
  }
  g.turn = next; g.darts = []; g.bust = false; g.ended = false; g.from = g.score[next];
  g.said = `${said}${names[next]} to throw.${R.target ? ` ${R.target(g)}.` : ''}`;
}

/** Where a player aims now (a regular's throw; the aim a turn starts on). */
export const dartsAim = (g: DartsGame, me: number, skill: number) => DARTS_RULES[g.mode].aim(g, me, skill);

/** A player walks away mid-game: out of it; the last one left wins. */
export function dropOut(g: DartsGame, seat: number, names: string[]): void {
  if (g.winner >= 0 || g.out[seat]) return;
  g.out[seat] = true;
  if (g.turn === seat) g.ended = true;
  const left = Array.from({ length: g.n }, (_, i) => i).filter((i) => !g.out[i]);
  if (left.length === 1 && g.n > 1) { g.winner = left[0]; g.said = `${names[left[0]]} wins: everyone else has gone.`; }
}
