// Darts modes that count down or race round: 501 and 301 (each from their number down to exactly 0,
// double in and double out as you choose; a bust puts the turn's score back), and Round the Clock
// (1 to 20 in order, then the bull; doubles and trebles can skip you ahead).
import { target as checkout } from './darts';
import { type DartsOpt, type DartsRules, has, numOf } from './dartsTypes';

/** Where to aim with `left` to go when any finish will do. */
function anyFinish(left: number): { n: number; mult: number } {
  if (left <= 20) return { n: left, mult: 1 };
  if (left === 25 || left === 50) return { n: left, mult: left === 50 ? 2 : 1 };
  if (left <= 60 && left % 3 === 0) return { n: left / 3, mult: 3 };
  if (left <= 40 && left % 2 === 0) return { n: left / 2, mult: 2 };
  return left > 60 ? { n: 20, mult: 3 } : { n: Math.min(20, left - 20), mult: 1 };
}

export const x01 = (start: number, defaults: DartsOpt[]): DartsRules => ({
  name: String(start), min: 1, opts: ['doubleIn', 'doubleOut'], defaults, legs: true,
  start(g) {
    g.score = Array(g.n).fill(start);
    g.flag = Array(g.n).fill(!has(g, 'doubleIn'));
    const how = [has(g, 'doubleIn') && 'double in', has(g, 'doubleOut') && 'double out'].filter(Boolean).join(', ');
    return `${start}${how ? `, ${how}` : ''}.`;
  },
  dart(g, hit, names) {
    const me = g.turn, who = names[me];
    if (!g.flag[me]) {
      if (hit.mult !== 2) { g.said = `${who}: ${hit.label}. Not on yet: a double to start.`; return 0; }
      g.flag[me] = true;
    }
    const after = g.score[me] - hit.score, out = has(g, 'doubleOut');
    if (after === 0 && (!out || hit.mult === 2)) { g.score[me] = 0; g.winner = me; g.said = `${who} checks out on ${hit.label}!`; return hit.score + 30; }
    if (after < 0 || (out && after < 2)) {
      g.score[me] = g.from; g.bust = true;
      g.said = `${hit.label}. Bust! ${who} stays on ${g.from}.`;
      return 0;
    }
    g.score[me] = after;
    g.said = g.darts.length === 3 ? `${who} scores ${g.from - after}. ${after} left.` : `${who}: ${hit.label}`;
    return hit.score;
  },
  aim(g, me) {
    if (!g.flag[me]) return { n: 20, mult: 2 };
    return has(g, 'doubleOut') ? checkout(g.score[me]) : anyFinish(g.score[me]);
  },
  line: (g, i) => ({ score: String(g.score[i]), ...(g.flag[i] ? {} : { note: 'not on' }) }),
});

/** The clock's targets in order. */
const CLOCK = [...Array.from({ length: 20 }, (_, i) => i + 1), 25];
const clockName = (k: number) => (k >= CLOCK.length ? 'done' : CLOCK[k] === 25 ? 'the bull' : String(CLOCK[k]));

export const clock: DartsRules = {
  name: 'Round the Clock', min: 1, opts: ['skip'], defaults: [],
  start(g) { g.score = Array(g.n).fill(0); return `Round the Clock: 1 to 20 in order, then the bull.${has(g, 'skip') ? ' Doubles and trebles skip ahead.' : ''}`; },
  dart(g, hit, names) {
    const me = g.turn, who = names[me], want = CLOCK[g.score[me]];
    if (numOf(hit) !== want) { g.said = `${who}: ${hit.label}. Still on ${clockName(g.score[me])}.`; return 0; }
    if (want === 25) { g.score[me] = CLOCK.length; g.winner = me; g.said = `${who} hits the bull and goes round the clock!`; return 50; }
    g.score[me] = Math.min(CLOCK.length - 1, g.score[me] + (has(g, 'skip') ? hit.mult : 1));
    g.said = `${who}: ${hit.label}. On to ${clockName(g.score[me])}.`;
    return 20;
  },
  aim: (g, me) => ({ n: CLOCK[Math.min(g.score[me], CLOCK.length - 1)], mult: 1 }),
  line: (g, i) => ({ score: clockName(g.score[i]), note: `${g.score[i]} of 21` }),
};
