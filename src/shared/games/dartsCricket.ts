// Cricket: 20 down to 15 and the bull. Three marks closes a number for you (a double is two, a
// treble three; the outer bull one, the bullseye two); past that, a number you've closed and someone
// else hasn't scores. Close everything while ahead on points (or level) and you've won. Cut-throat:
// the points go on everyone still open instead, and the lowest wins.
import { type DartsGame, type DartsRules, bullMarks, has, numOf } from './dartsTypes';

export const CRICKET = [20, 19, 18, 17, 16, 15, 25];
const label = (v: number) => (v === 25 ? 'the bull' : `${v}s`);
const others = (g: DartsGame, me: number) => Array.from({ length: g.n }, (_, j) => j).filter((j) => j !== me && !g.out[j]);
const closed = (g: DartsGame, j: number, k: number) => g.marks[j][k] >= 3;
const allClosed = (g: DartsGame, j: number) => CRICKET.every((_, k) => closed(g, j, k));

export const cricket: DartsRules = {
  name: 'Cricket', min: 1, opts: ['cutThroat'], defaults: [], legs: true,
  start(g) {
    g.score = Array(g.n).fill(0);
    g.marks = Array.from({ length: g.n }, () => CRICKET.map(() => 0));
    return has(g, 'cutThroat') ? 'Cut-throat cricket: your points go on the others. Lowest wins.' : 'Cricket: close 20 down to 15 and the bull, and score on what they haven\'t.';
  },
  dart(g, hit, names) {
    const me = g.turn, who = names[me], k = CRICKET.indexOf(numOf(hit)), cut = has(g, 'cutThroat');
    if (k < 0) { g.said = `${who}: ${hit.label}`; return 0; }
    const v = CRICKET[k], marks = v === 25 ? bullMarks(hit) : hit.mult;
    const was = closed(g, me, k);
    let over = 0;
    for (let i = 0; i < marks; i++) { if (g.marks[me][k] < 3) g.marks[me][k]++; else over++; }
    const open = others(g, me).filter((j) => !closed(g, j, k));
    let pts = '';
    if (over && open.length) {
      if (cut) { for (const j of open) g.score[j] += over * v; pts = `, ${over * v} on ${open.map((j) => names[j]).join(' and ')}`; }
      else { g.score[me] += over * v; pts = `, ${over * v} points`; }
    }
    g.said = `${who}: ${hit.label}${!was && closed(g, me, k) ? `, closes ${label(v)}` : ''}${pts}`;
    // Everything closed, and the points stand right: won.
    const rest = others(g, me).map((j) => g.score[j]);
    if (allClosed(g, me) && (cut ? rest.every((s) => g.score[me] <= s) : rest.every((s) => g.score[me] >= s))) { g.winner = me; g.said += `. ${who} wins!`; }
    return (marks - over + (pts ? over : 0)) * v;
  },
  aim(g, me) {
    const ks = CRICKET.map((_, k) => k), them = others(g, me), cut = has(g, 'cutThroat');
    const at = (k: number) => ({ n: CRICKET[k], mult: CRICKET[k] === 25 ? 2 : 3 });
    // Somewhere to score: closed here, open for one of them.
    const scoring = ks.filter((k) => closed(g, me, k) && them.some((j) => !closed(g, j, k)));
    const best = Math.max(0, ...them.map((j) => g.score[j])), low = Math.min(Infinity, ...them.map((j) => g.score[j]));
    const behind = cut ? g.score[me] > low : g.score[me] < best;
    if (scoring.length && (behind || cut)) return at(scoring[0]);
    // Close what they can score on first, then the highest still open.
    const danger = ks.find((k) => !closed(g, me, k) && them.some((j) => closed(g, j, k)));
    const next = danger ?? ks.find((k) => !closed(g, me, k));
    return at(next ?? scoring[0] ?? 0);
  },
  line: (g, i) => ({ score: String(g.score[i]) }),
};
