// Nine-ball (games/poolRules.ts has what every game shares): balls 1 to 9 racked in a diamond, the 1 on
// the foot spot and the 9 in the middle. Every shot hits the lowest ball on the table first; pocket
// anything legally and shoot again, and the 9 down on a legal shot (the break, a combination) wins. The
// break, from behind the head string, hits the 1 first and drops a ball or drives four to a cushion.
// The shot after the break may be a push out: the cue ball anywhere, no ball or cushion needed, and the
// other side takes the table as it lies or hands it back. Fouls (a scratch, hitting nothing or the wrong
// ball first, nothing reaching a cushion after the hit, a ball off the table) give ball in hand
// anywhere; a 9 down on a foul or a push is spotted; three fouls in a row lose the game.
import { type Ball, FOOT_X, HEAD_X, R, rackSpot, type ShotEvents } from './pool';
import { before, type Called, count, legalBreak, offTable, type PoolGame, type PoolRules, respot } from './poolRules';

/** The diamond: rows of 1, 2, 3, 2, 1 from the foot spot, the 1 in front, the 9 in the middle. */
function rack(rand: () => number): Ball[] {
  const rest = [2, 3, 4, 5, 6, 7, 8];
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  const balls: Ball[] = [{ n: 0, x: HEAD_X, y: 0, on: true }];
  [1, 2, 3, 2, 1].forEach((wide, r) => {
    for (let k = 0; k < wide; k++) {
      const n = r === 0 ? 1 : r === 2 && k === 1 ? 9 : rest.pop()!;
      balls.push({ n, x: rackSpot(r, 0).x, y: (k - (wide - 1) / 2) * (2 * R + 0.0004), on: true });
    }
  });
  return balls;
}

/** The lowest numbered ball on the table. */
export const lowest = (s: PoolGame) => Math.min(...s.balls.filter((b) => b.on && b.n !== 0).map((b) => b.n));

function afterShot(s: PoolGame, ev: ShotEvents, names: [string, string], called: Called = {}): void {
  const me = s.turn, them = 1 - me, who = names[me], other = names[them];
  const wasBreak = s.breakShot, pushing = s.push === 'may' && !!called.push;
  const low = lowest(before(s, ev));
  const scratch = ev.potted.includes(0), nine = ev.potted.includes(9);
  let foul = scratch ? 'scratched' : offTable(ev) ? 'put a ball off the table' : '';
  if (!foul && !pushing) {
    if (ev.first < 0) foul = 'missed everything';
    else if (ev.first !== low) foul = `hit the ${ev.first} before the ${low}`;
    else if (wasBreak && !legalBreak(ev)) foul = 'broke without four balls reaching a cushion';
    else if (!wasBreak && !ev.potted.length && !ev.railAfter) foul = 'no ball reached a cushion';
  }
  s.breakShot = false;
  s.hand = '';
  s.push = '';
  if (scratch) respot(s, 0, HEAD_X, 0);
  if (nine && (foul || pushing)) respot(s, 9, FOOT_X, 0);
  const spotted = nine && (foul || pushing) ? ' The 9 is spotted.' : '';
  if (foul) {
    s.fouls[me]++;
    if (s.fouls[me] >= 3) { s.winner = them; s.said = `${who} fouls three times running. ${other} wins.`; return; }
    s.turn = them;
    s.hand = 'anywhere';
    if (wasBreak) s.push = 'may';
    s.said = `Foul: ${who} ${foul}.${spotted} Ball in hand for ${other}.${s.fouls[me] === 2 ? ` ${who} is on two fouls.` : ''}`;
    return;
  }
  s.fouls[me] = 0;
  if (pushing) { s.turn = them; s.push = 'choose'; s.said = `${who} pushes out.${spotted} ${other} takes the shot or hands it back.`; return; }
  if (nine) { s.winner = me; s.said = `${who} sinks the 9${wasBreak ? ' on the break' : ''} and wins.`; return; }
  const down = ev.potted.filter((n) => n !== 0);
  if (wasBreak) s.push = 'may';
  if (down.length) s.said = `${who} ${wasBreak ? 'breaks and pockets' : 'pockets'} ${count(down)}. On the ${lowest(s)}. Shoot again.`;
  else { s.turn = them; s.said = `${who} ${wasBreak ? 'breaks' : 'misses'}. ${other} to shoot.`; }
}

/** After a push out, the one to shoot takes the table as it lies, or hands it back. */
export function choosePush(s: PoolGame, take: boolean, names: [string, string]): void {
  if (s.push !== 'choose') return;
  s.push = '';
  if (take) { s.said = `${names[s.turn]} takes the shot. On the ${lowest(s)}.`; return; }
  s.turn = 1 - s.turn;
  s.said = `${names[1 - s.turn]} hands it back. ${names[s.turn]} to shoot.`;
}

export const NINE_BALL: PoolRules = {
  name: '9-Ball',
  rack,
  legalFirst: (s) => { const low = lowest(s); return (n) => n === low; },
  mustCall: () => false,
  afterShot,
};
