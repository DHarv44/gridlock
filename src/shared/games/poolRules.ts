// Eight-ball, bar rules (games/pool.ts has the table): break from behind the head string; the table's
// open until someone pockets a ball legally, which makes that kind (solids 1-7, stripes 9-15) theirs;
// keep shooting while you pocket your own; clear yours, then the 8 wins it. Fouls (the cue ball in a
// pocket, hitting nothing, hitting the other kind or the 8 first, nothing reaching a cushion after
// the hit) give the other player ball in hand anywhere. The 8 down early, or on a foul, loses it.
// No calling pockets. An 8 on the break is spotted again.
import { type Ball, FOOT_X, HEAD_X, isSolid, isStripe, placeable, R, type ShotEvents } from './pool';

export type Group = 'solids' | 'stripes' | null;
export interface EightBall {
  balls: Ball[];
  /** Whose shot (0 or 1). */
  turn: number;
  groups: [Group, Group];
  /** The next shot's the break; `hand`: the shooter places the cue ball first ('kitchen': behind the
   *  head string, for the break). */
  breakShot: boolean;
  hand: '' | 'anywhere' | 'kitchen';
  /** Who won (-1: still playing). */
  winner: number;
  /** What the last shot did, in words ("Solids for Sal. Shoot again."). */
  said: string;
}

export function newEightBall(balls: Ball[], first: number): EightBall {
  return { balls, turn: first, groups: [null, null], breakShot: true, hand: 'kitchen', winner: -1, said: '' };
}

const ofGroup = (g: Group, n: number) => (g === 'solids' ? isSolid(n) : g === 'stripes' ? isStripe(n) : false);
/** Whose kind of ball is still on the table. */
export const left = (s: EightBall, g: Group) => s.balls.filter((b) => b.on && ofGroup(g, b.n)).length;
/** The balls the shooter may hit first: their kind, the 8 once that's cleared, anything but the 8 while open. */
export function legalFirst(s: EightBall, seat = s.turn): (n: number) => boolean {
  const g = s.groups[seat];
  if (!g) return (n) => n !== 8 && n !== 0;
  if (!left(s, g)) return (n) => n === 8;
  return (n) => ofGroup(g, n);
}

/** Settles a shot just played (its events, the balls as they lie now); `names` for the words. */
export function afterShot(s: EightBall, ev: ShotEvents, names: [string, string]): void {
  const me = s.turn, them = 1 - me, who = names[me];
  const g = s.groups[me];
  const wasCleared = !!g && left(s, g) + ev.potted.filter((n) => ofGroup(g, n)).length === 0;
  const legal = legalFirst({ ...s, balls: s.balls.map((b) => ({ ...b, on: b.on || ev.potted.includes(b.n) })) }, me);
  const scratch = ev.potted.includes(0);
  let foul = scratch ? 'scratched' : ev.first < 0 ? 'hit nothing' : !legal(ev.first) ? `hit the ${ev.first === 8 ? '8' : 'wrong ball'} first` : '';
  if (!foul && !s.breakShot && !ev.potted.length && !ev.railAfter) foul = 'no ball reached a cushion';
  const eight = ev.potted.includes(8);
  const wasBreak = s.breakShot;
  s.breakShot = false;
  s.hand = '';
  if (scratch) respot(s, 0, HEAD_X, 0);
  if (eight) {
    if (wasBreak) { respot(s, 8, FOOT_X, 0); s.said = `${who} sinks the 8 on the break. It's spotted.`; }
    else if (wasCleared && !foul) { s.winner = me; s.said = `${who} sinks the 8 and wins.`; return; }
    else { s.winner = them; s.said = `${who} ${foul ? 'fouls on' : 'sinks'} the 8 too early. ${names[them]} wins.`; return; }
  }
  // An open table: the first ball pocketed legally (not on the break) decides the kinds.
  const own = ev.potted.filter((n) => n !== 0 && n !== 8);
  if (!foul && !g && !wasBreak && own.length) {
    const kind: Group = isSolid(own[0]) ? 'solids' : 'stripes';
    s.groups[me] = kind;
    s.groups[them] = kind === 'solids' ? 'stripes' : 'solids';
  }
  const mine = s.groups[me];
  const scored = mine ? own.some((n) => ofGroup(mine, n)) : own.length > 0;
  if (foul) {
    s.turn = them;
    s.hand = 'anywhere';
    s.said = `Foul: ${who} ${foul}. Ball in hand for ${names[them]}.`;
  } else if (scored) {
    s.said = `${who} ${mine && !g ? `takes ${mine}` : 'pockets'} ${own.length > 1 ? `${own.length} balls` : `the ${own[0]}`}. Shoot again.`;
  } else {
    s.turn = them;
    s.said = wasBreak ? `${who} breaks. ${names[them]} to shoot.` : `${who} misses. ${names[them]} to shoot.`;
  }
}

/** A ball back on the table at (x, y), or the nearest clear spot behind it along the table. */
function respot(s: EightBall, n: number, x: number, y: number): void {
  const b = s.balls.find((q) => q.n === n);
  if (!b) return;
  b.on = false;
  for (let k = 0; k < 40; k++) {
    const tx = x + (n === 0 ? -1 : 1) * k * 2.1 * R;
    if (placeable(s.balls.filter((q) => q.n !== n), tx, y, false)) { b.x = tx; b.y = y; b.on = true; return; }
  }
  b.x = x; b.y = y; b.on = true;
}
