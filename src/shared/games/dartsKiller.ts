// Killer: everyone's dealt a number and starts with three lives (five, if you like). Hit your own
// number's double and you're a killer; a killer who hits someone's double takes a life off them (and
// one off themselves, hitting their own). No lives left and you're out; the last one standing wins.
import { type DartsGame, type DartsRules, has, plural } from './dartsTypes';

const alive = (g: DartsGame) => Array.from({ length: g.n }, (_, j) => j).filter((j) => !g.out[j]);
const lives = (k: number) => (k > 0 ? '●'.repeat(k) : 'out');

/** A life off `j`: out at none, and the game's won if one's left standing. */
function loseLife(g: DartsGame, j: number, names: string[]): string {
  g.score[j] = Math.max(0, g.score[j] - 1);
  let said = g.score[j] ? '' : ` ${names[j]} is out!`;
  if (!g.score[j]) { g.out[j] = true; if (j === g.turn) g.ended = true; }
  const left = alive(g);
  if (left.length === 1) { g.winner = left[0]; said += ` ${names[left[0]]} wins!`; }
  return said;
}

export const killer: DartsRules = {
  name: 'Killer', min: 2, opts: ['fiveLives'], defaults: [], replay: 'knockout',
  start(g, names, rand) {
    const pool = Array.from({ length: 20 }, (_, i) => i + 1);
    g.num = names.map(() => pool.splice(Math.floor(rand() * pool.length), 1)[0]);
    g.score = Array(g.n).fill(has(g, 'fiveLives') ? 5 : 3);
    g.flag = Array(g.n).fill(false);
    return `Killer. ${names.map((nm, i) => `${nm} has ${g.num[i]}`).join(', ')}. Hit your own double to become a killer.`;
  },
  dart(g, hit, names) {
    const me = g.turn, who = names[me];
    const owner = hit.mult === 2 && hit.label !== 'Bull' ? g.num.findIndex((k, j) => k === hit.score / 2 && !g.out[j]) : -1;
    if (owner < 0) { g.said = `${who}: ${hit.label}`; return 0; }
    if (owner === me && !g.flag[me]) { g.flag[me] = true; g.said = `${who}: ${hit.label}. ${who} is a killer!`; return 40; }
    if (owner === me) { g.said = `${who} hits their own double and loses a life.${loseLife(g, me, names)}`; return 0; }
    if (!g.flag[me]) { g.said = `${who}: ${hit.label}, ${names[owner]}'s double. Not a killer yet.`; return 0; }
    g.said = `${who} takes a life off ${names[owner]}.${loseLife(g, owner, names)}`;
    return 40;
  },
  aim(g, me) {
    if (!g.flag[me]) return { n: g.num[me], mult: 2 };
    // The one closest to out (a killer first: they're the danger).
    const them = alive(g).filter((j) => j !== me).sort((a, b) => g.score[a] - g.score[b] || Number(g.flag[b]) - Number(g.flag[a]));
    return { n: g.num[them[0] ?? me], mult: 2 };
  },
  line: (g, i) => ({ score: lives(g.score[i]), note: `D${g.num[i]}${g.flag[i] ? ' · killer' : ''}${g.out[i] ? '' : ` · ${plural(g.score[i], 'life', 'lives')}`}` }),
};
