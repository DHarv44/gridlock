// Eight-ball (games/poolRules.ts has what every game shares). The break, from behind the head string:
// legal if a ball drops or four reach a cushion, else the table's racked again for the other side to
// break; a scratch on it is ball in hand behind the line for the other side; the 8 down on it is
// spotted and the breaker shoots on. The table's open after the break, whatever went down: the first
// ball pocketed legally makes that kind (solids 1-7, stripes 9-15) the shooter's, and on an open table
// anything but the 8 may be hit first. Pocket your own and shoot again; clear them, then the 8 in the
// pocket you call wins it. Fouls (a scratch, hitting nothing or the wrong ball first, nothing reaching
// a cushion after the hit, a ball off the table) give ball in hand anywhere. The 8 down early, on a
// foul, off the table or in another pocket than called, loses it.
import { FOOT_X, HEAD_X, isSolid, isStripe, rack, type ShotEvents } from './pool';
import { before, type Called, count, type Group, legalBreak, offTable, type PoolGame, type PoolRules, respot, stayedHome } from './poolRules';

const ofGroup = (g: Group, n: number) => (g === 'solids' ? isSolid(n) : g === 'stripes' ? isStripe(n) : false);
/** Whose kind of ball is still on the table. */
export const left = (s: PoolGame, g: Group) => s.balls.filter((b) => b.on && ofGroup(g, b.n)).length;

function legalFirst(s: PoolGame, seat = s.turn): (n: number) => boolean {
  const g = s.groups[seat];
  if (!g) return (n) => n !== 8 && n !== 0;
  if (!left(s, g)) return (n) => n === 8;
  return (n) => ofGroup(g, n);
}

function afterShot(s: PoolGame, ev: ShotEvents, names: [string, string], called: Called = {}): void {
  const me = s.turn, them = 1 - me, who = names[me], other = names[them];
  const g = s.groups[me], wasBreak = s.breakShot, from = s.hand;
  const wasCleared = !!g && left(before(s, ev), g) === 0;
  const legal = legalFirst(before(s, ev), me);
  const scratch = ev.potted.includes(0), eight = ev.potted.includes(8);
  let foul = scratch ? 'scratched' : ev.first < 0 ? 'missed everything' : '';
  if (!foul && !wasBreak) {
    if (!legal(ev.first)) foul = ev.first === 8 ? 'hit the 8 first' : 'hit the wrong ball first';
    else if (stayedHome(from, ev)) foul = 'shot at a ball behind the line';
    else if (!ev.potted.length && !ev.railAfter) foul = 'no ball reached a cushion';
    else if (offTable(ev)) foul = 'put a ball off the table';
  }
  s.breakShot = false;
  s.hand = '';
  if (scratch) respot(s, 0, HEAD_X, 0);
  const down = ev.potted.filter((n) => n !== 0);

  if (wasBreak) {
    if (eight) respot(s, 8, FOOT_X, 0);
    const spotted = eight ? ' The 8 is spotted.' : '';
    if (scratch) { s.turn = them; s.hand = 'kitchen'; s.said = `${who} scratches on the break.${spotted} Ball in hand behind the line for ${other}.`; return; }
    if (!legalBreak(ev)) { s.rerack = true; s.breakShot = true; s.hand = 'kitchen'; s.turn = them; s.said = `Illegal break: four balls have to reach a cushion. ${other} breaks.`; return; }
    if (down.length) { s.said = `${who} breaks and pockets ${count(down)}.${spotted} The table's open. Shoot again.`; return; }
    s.turn = them; s.said = `${who} breaks. The table's open. ${other} to shoot.`;
    return;
  }

  if (eight) {
    const pocket = ev.pockets[ev.potted.indexOf(8)];
    s.winner = them;
    if (!wasCleared) s.said = `${who} sinks the 8 early. ${other} wins.`;
    else if (pocket < 0) s.said = `${who} knocks the 8 off the table. ${other} wins.`;
    else if (foul) s.said = `${who} sinks the 8 but ${foul}. ${other} wins.`;
    else if (called.pocket !== undefined && called.pocket !== pocket) s.said = `${who} sinks the 8 in the wrong pocket. ${other} wins.`;
    else { s.winner = me; s.said = `${who} sinks the 8 and wins.`; }
    return;
  }
  // An open table: the first ball pocketed legally decides the kinds (the one hit first, if it dropped).
  const own = down;
  if (!foul && !g && own.length) {
    const kind: Group = isSolid(own.includes(ev.first) ? ev.first : own[0]) ? 'solids' : 'stripes';
    s.groups[me] = kind;
    s.groups[them] = kind === 'solids' ? 'stripes' : 'solids';
  }
  const mine = s.groups[me];
  const scored = !!mine && own.some((n) => ofGroup(mine, n));
  if (foul) {
    s.turn = them;
    s.hand = 'anywhere';
    s.said = `Foul: ${who} ${foul}. Ball in hand for ${other}.`;
  } else if (scored) {
    const onEight = !left(s, mine) ? ' On the 8.' : '';
    s.said = `${who} ${!g ? `takes ${mine} with` : 'pockets'} ${count(own)}.${onEight} Shoot again.`;
  } else {
    s.turn = them;
    s.said = `${who} ${own.length ? `pockets ${count(own)} for ${other}` : 'misses'}. ${other} to shoot.`;
  }
}

export const EIGHT_BALL: PoolRules = {
  name: '8-Ball',
  rack,
  legalFirst,
  mustCall: (s) => { const g = s.groups[s.turn]; return !!g && left(s, g) === 0; },
  afterShot,
};
