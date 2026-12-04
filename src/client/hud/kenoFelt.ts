// The keno monitor up close (hud/kenoScreen.ts builds the screen round it): the lit screen on the
// bar's wall (render/kenoFace.ts) brought to the counter. KENO, the game and the clock along the top;
// the eighty numbers in two blocks of forty, your spots red, the draw lighting them gold ball by ball
// and a hit flaring; down the right the chute (the last ball big, the twenty racked as they come) and
// the pay table with the line you're on lit; your ticket along the foot. A winning draw ends on a
// banner over the board. The clock counts itself down (`data-until`, hud/tableRoom.ts), so the felt
// only changes when a ball comes out or you mark a number, and each animation plays once.
import { BALL_MS, ballsOut, type KenoState } from '../game/kenoState';
import { money as $ } from './tableFelt';

export interface KenoFeltIn {
  s: KenoState | null;
  /** The ticket in play's spots, or the ones being marked. */
  spots: number[];
  /** A number's click (its data-a) while you can mark; null with a ticket in play. */
  mark: ((n: number) => string) | null;
  /** The pad's pick on the board. */
  cur: number;
  pays: number[][];
  bet: number;
  draws: number;
}

/** How long a ball's landing and a win's banner stay on (ms). */
const LAND_MS = 700, WIN_MS = 3200;

export function kenoFelt(f: KenoFeltIn): string {
  const { s, spots } = f, now = performance.now();
  const out = s ? ballsOut(s) : 0, total = s?.drawn.length ?? 20, done = !!s && out >= total;
  const drawn = s ? s.drawn.slice(0, out) : [], lit = new Set(drawn);
  const t = s?.ticket ?? null;
  // This draw is your ticket's (one bought and waiting on its first draw isn't marked against it).
  const waiting = !!t && t.left > 0 && t.left === t.draws;
  const yours = !!s && !!t?.last && t.last.game === s.game && !waiting;
  const hit = (n: number) => yours && lit.has(n) && spots.includes(n) && t!.spots.includes(n);
  const caught = yours ? t!.spots.filter((n) => lit.has(n)).length : 0;
  const newest = out ? drawn[out - 1] : 0;
  const landing = !!s && out > 0 && now - (s.seenAt + (out - 1) * BALL_MS) < LAND_MS;
  const won = yours && done && t!.last!.paid > 0 && now - (s!.seenAt + (total - 1) * BALL_MS) < WIN_MS;

  // The board: a draw that isn't yours shows faint once it's over, so the spots you mark stand out.
  const cell = (n: number) => {
    const cls = [spots.includes(n) && 'mine', lit.has(n) && (yours || !done ? 'lit' : 'old'), hit(n) && 'hit',
      n === newest && landing && 'new', n === f.cur && 'cur'].filter(Boolean).join(' ');
    return f.mark ? `<button class="kn-n ${cls}" ${f.mark(n)}>${n}</button>` : `<span class="kn-n ${cls}">${n}</span>`;
  };
  const block = (from: number) => `<div class="kn-block">${Array.from({ length: 40 }, (_, i) => cell(from + i)).join('')}</div>`;

  const clock = !s ? '<b>—</b>' : done ? `<b data-until="${Math.round(s.nextAt)}"></b>`
    : `<b>${out}<small> / ${total}</small></b><i class="kn-prog"><i style="width:${(out / total) * 100}%"></i></i>`;
  const head = `<div class="kn-head"><div class="kn-logo">KENO</div>
    <div class="kn-stat"><span>Game</span><b>${s ? s.game : '—'}</b></div>
    <div class="kn-stat kn-clock"><span>${s && !done ? 'Drawing' : 'Next draw'}</span>${clock}</div></div>`;

  const ball = (n: number) => `<i class="kn-ball${hit(n) ? ' hit' : ''}${n === newest && landing ? ' new' : ''}">${n}</i>`;
  const chute = `<div class="kn-chute"><div class="kn-big">${newest ? ball(newest) : ''}</div>
    <div class="kn-rack">${Array.from({ length: total }, (_, i) => (i < out ? ball(drawn[i]) : '<i class="kn-slot"></i>')).join('')}</div></div>`;

  // The pay table for your spots (the catch you're on lit as the balls come out, gold when it pays);
  // with none marked, each spot count's top prize.
  const row = (label: string, pay: number, cls = '') => `<div class="kn-pay${cls}"><span>${label}</span><b>${$(pay * f.bet)}</b></div>`;
  const line = f.pays[spots.length] ?? [];
  const table = spots.length
    ? `<div class="kn-ph"><b>${spots.length} spot</b><span>${$(f.bet)} a game</span></div>${line.map((p, c) => (p ? row(`Catch ${c}`, p, yours && c === caught ? (done ? ' hit' : ' on') : '') : '')).reverse().join('')}`
    : `<div class="kn-ph"><b>Top prizes</b><span>${$(f.bet)} a game</span></div>${f.pays.map((l, n) => (n ? row(`${n} spot`, Math.max(...l)) : '')).reverse().join('')}`;

  // Your ticket: its numbers (hits gold), the bet, the games, what this draw's caught, what it's won.
  const left = t && t.left > 0 ? t.left : 0;
  const pending = yours && !done ? t!.last!.paid : 0;
  const wonSoFar = t && (left || yours) ? t.won - pending : 0;
  const nums = [...spots].sort((a, b) => a - b).map((n) => `<i${hit(n) ? ' class="hit"' : ''}>${n}</i>`).join('');
  const strip = `<div class="kn-strip">
    <div class="kn-nums"><span>Your numbers</span><p>${nums || '<i class="none">—</i>'}</p></div>
    <div><span>Bet</span><b>${$(f.bet)}</b></div>
    ${left ? `<div><span>Games left</span><b>${left}<small> of ${t!.draws}</small></b></div>` : `<div><span>Games</span><b>${f.draws}</b></div>`}
    ${yours ? `<div><span>Caught</span><b>${caught}<small> of ${t!.spots.length}</small></b></div>` : ''}
    ${wonSoFar > 0 ? `<div class="kn-won"><span>Won</span><b>${$(wonSoFar)}</b></div>` : ''}
    <div class="kn-total"><span>${left ? 'Ticket' : 'Total'}</span><b>${$(f.bet * f.draws)}</b></div></div>`;

  const win = won ? `<div class="kn-win"><span>Winner</span><b>${$(t!.last!.paid)}</b><em>Caught ${t!.last!.caught} of ${t!.spots.length}</em></div>` : '';
  return `<div class="kn${won ? ' won' : ''}">${head}<div class="kn-board">${block(1)}<div class="kn-mid"></div>${block(41)}</div>${win}<div class="kn-rail">${chute}<div class="kn-pays">${table}</div></div>${strip}</div>`;
}
