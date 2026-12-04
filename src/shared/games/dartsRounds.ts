// Darts modes played over a set number of rounds, every player aiming at the same thing each round;
// the highest score after the last round wins (level at the top: those play on, a round at a time,
// on the bull). Baseball: nine innings, inning n the n's (a single 1 run, a double 2, a triple 3).
// Shanghai: round n the n's, scoring what you hit; a single, double and triple of it in one turn wins
// outright. Halve-It: a target each round (a number, any double, any triple, the bull); miss it with
// all three darts and your score's halved.
import type { Hit } from './darts';
import { type DartsGame, type DartsRules, bullMarks, has, numOf, plural } from './dartsTypes';

const ORD = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'];
/** Past the last round: sudden death on the bull. */
const extra = (g: DartsGame, rounds: number) => g.round > rounds;
const bullText = 'Sudden death: the bull';

export const baseball: DartsRules = {
  name: 'Baseball', min: 1, opts: [], defaults: [], rounds: () => 9,
  start(g) { g.score = Array(g.n).fill(0); return 'Baseball: nine innings, the 1s in the first up to the 9s. A single is a run, a double two, a triple three.'; },
  dart(g, hit, names) {
    const me = g.turn, who = names[me];
    const runs = extra(g, 9) ? bullMarks(hit) : numOf(hit) === g.round ? hit.mult : 0;
    g.score[me] += runs;
    g.said = `${who}: ${hit.label}${runs ? `, ${plural(runs, 'run')}` : ''}`;
    return runs * 15;
  },
  turnEnd(g, names) {
    const runs = g.score[g.turn] - g.from;
    g.said = `${names[g.turn]} scores ${plural(runs, 'run')}${extra(g, 9) ? ' in extra innings' : ` in the ${ORD[g.round - 1]}`}. ${g.score[g.turn]} in all.`;
  },
  aim: (g, _me, skill) => (extra(g, 9) ? { n: 25, mult: 2 } : { n: g.round, mult: skill > 0.55 ? 3 : 1 }),
  target: (g) => (extra(g, 9) ? 'Extra innings: the bull' : `Inning ${g.round} of 9: the ${g.round}s`),
  line: (g, i) => ({ score: String(g.score[i]), note: 'runs' }),
};

const shanghaiRounds = (g: DartsGame) => (has(g, 'long') ? 20 : 7);
export const shanghai: DartsRules = {
  name: 'Shanghai', min: 1, opts: ['long'], defaults: [], rounds: shanghaiRounds,
  start(g) { g.score = Array(g.n).fill(0); return `Shanghai: ${shanghaiRounds(g)} rounds, the 1s first. A single, double and triple of the number in one turn wins outright.`; },
  dart(g, hit, names) {
    const me = g.turn, who = names[me], end = extra(g, shanghaiRounds(g));
    const pts = end ? (bullMarks(hit) ? hit.score : 0) : numOf(hit) === g.round ? hit.score : 0;
    g.score[me] += pts;
    g.said = `${who}: ${hit.label}${pts ? `, ${pts}` : ''}`;
    if (!end && g.darts.length === 3 && [1, 2, 3].every((m) => g.darts.some((d) => numOf(d.hit) === g.round && d.hit.mult === m))) {
      g.winner = me; g.said = `Shanghai! ${who} hits the single, double and triple ${g.round} and wins.`;
      return 100;
    }
    return pts;
  },
  turnEnd(g, names) { g.said = `${names[g.turn]} scores ${g.score[g.turn] - g.from}. ${g.score[g.turn]} in all.`; },
  aim: (g) => (extra(g, shanghaiRounds(g)) ? { n: 25, mult: 2 } : { n: g.round, mult: 3 }),
  target: (g) => (extra(g, shanghaiRounds(g)) ? bullText : `Round ${g.round} of ${shanghaiRounds(g)}: the ${g.round}s`),
  line: (g, i) => ({ score: String(g.score[i]) }),
};

/** Halve-It's rounds: a number, any double (-2), any triple (-3), the bull (25). */
const HALVE = [15, 16, -2, 17, 18, -3, 19, 20, 25];
const halveTarget = (g: DartsGame) => (g.round > HALVE.length ? 25 : HALVE[g.round - 1]);
const halveName = (t: number) => (t === -2 ? 'any double' : t === -3 ? 'any triple' : t === 25 ? 'the bull' : `the ${t}s`);
const onTarget = (t: number, h: Hit) => (t === -2 ? h.mult === 2 : t === -3 ? h.mult === 3 : numOf(h) === t);
export const halveit: DartsRules = {
  name: 'Halve-It', min: 1, opts: [], defaults: [], rounds: () => HALVE.length,
  start(g) { g.score = Array(g.n).fill(40); return 'Halve-It: hit each round\'s target or your score\'s halved. 40 to start.'; },
  dart(g, hit, names) {
    const me = g.turn, who = names[me], pts = onTarget(halveTarget(g), hit) ? hit.score : 0;
    g.score[me] += pts;
    g.said = `${who}: ${hit.label}${pts ? `, ${pts}` : ''}`;
    return pts;
  },
  turnEnd(g, names) {
    const me = g.turn, t = halveTarget(g);
    if (g.darts.some((d) => onTarget(t, d.hit))) { g.said = `${names[me]} scores ${g.score[me] - g.from}. ${g.score[me]} in all.`; return; }
    g.score[me] = Math.floor(g.score[me] / 2);
    g.said = `${names[me]} misses ${halveName(t)}. Halved to ${g.score[me]}.`;
  },
  aim(g) {
    const t = halveTarget(g);
    return t === -2 ? { n: 20, mult: 2 } : t === -3 ? { n: 20, mult: 3 } : t === 25 ? { n: 25, mult: 2 } : { n: t, mult: 3 };
  },
  target: (g) => (g.round > HALVE.length ? bullText : `Round ${g.round} of ${HALVE.length}: ${halveName(halveTarget(g))}`),
  line: (g, i) => ({ score: String(g.score[i]) }),
};
