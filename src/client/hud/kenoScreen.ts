// A bar's keno screen up close, in the bar games' box (hud/tableRoom.ts), laid out like a bar keno
// monitor and its ticket: the eighty numbers in two blocks of forty (tap to mark your spots), the
// draw coming out ball by ball over them, the game number and the clock to the next draw, the pay
// table for the spots you've marked; along the foot, the bet a draw, how many draws, quick pick and
// buy. The server draws for the whole bar and pays out (systems/keno.ts); the rules are games/keno.ts.
import { KENO_MAX_SPOTS, kenoQuickPick } from '../../shared/games/keno';
import { TABLES } from '../../shared/packs';
import type { YouState } from '../../shared/protocol';
import { type TableSpot, tableTitle } from '../../shared/world/tables';
import { ballsOut, kenoOf, type KenoState } from '../game/kenoState';
import { cashLine, type TableScreen } from './cardTable';
import { esc, money as $, type Act, type TableSend } from './tableFelt';
import './keno.css';

/** Your ticket being filled in (kept while you're about). */
const ui = { spots: [] as number[], bet: 1, draws: 1 };

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function kenoScreen(spot: TableSpot, you: YouState, send: TableSend, a: Act): TableScreen {
  const spec = TABLES[spot.spec], k = spec.keno!, s = kenoOf(spot.id);
  if (!k.bets.includes(ui.bet)) ui.bet = k.bets[0];
  if (!k.draws.includes(ui.draws)) ui.draws = k.draws[0];
  const ticket = s?.ticket && s.ticket.left > 0 ? s.ticket : null;
  // A ticket in play shows its own spots; otherwise the ones you're marking.
  const spots = ticket ? ticket.spots : ui.spots;
  const toggle = (n: number) => () => {
    const i = ui.spots.indexOf(n);
    if (i >= 0) ui.spots.splice(i, 1);
    else if (ui.spots.length < KENO_MAX_SPOTS) ui.spots.push(n);
  };
  const cost = ui.bet * ui.draws;
  // A ticket waiting on its first draw isn't marked against the last one.
  const waiting = !!ticket && ticket.left === ticket.draws;
  const base = {
    title: tableTitle(spot), sub: `${$(k.bets[0])} to ${$(k.bets[k.bets.length - 1])} a draw · a draw every ${k.every} seconds`,
    money: cashLine(you), cash: you.cash, log: [], leaveText: 'Step away', felt: felt(s, spots, ticket ? null : toggle, k.pays, ticket?.bet ?? ui.bet, a, waiting),
  };
  return {
    ...base,
    groups: [
      { name: 'Ticket', btns: [], selects: [
        { label: 'Bet $', value: ui.bet, options: k.bets, set: (v) => { ui.bet = v; } },
        { label: 'Draws', value: ui.draws, options: k.draws, set: (v) => { ui.draws = v; } },
      ] },
      { name: 'Spots', chips: true, btns: [
        { text: 'Quick pick', off: !!ticket, act: () => { ui.spots = kenoQuickPick(ui.spots.length || 5, Math.random); } },
        { text: 'Clear', off: !!ticket || !ui.spots.length, act: () => { ui.spots = []; } },
      ] },
    ],
    primary: ticket
      ? { text: `Ticket in play · ${ticket.left} draw${ticket.left === 1 ? '' : 's'} to go`, off: true, act: () => {} }
      : { text: ui.spots.length ? `Buy ticket · ${ui.spots.length} spot${ui.spots.length === 1 ? '' : 's'}` : 'Mark 1 to 10 numbers', price: $(cost),
        off: !ui.spots.length || you.cash + you.bank < cost, key: 'Enter',
        act: () => send({ op: 'knBuy', table: spot.id, k: [...ui.spots], n: ui.bet, m: ui.draws }) },
  };
}

/** The monitor: the board, the draw, the clock, your ticket and the pay table. */
function felt(s: KenoState | null, spots: number[], toggle: ((n: number) => () => void) | null, pays: number[][], bet: number, a: Act, waiting: boolean): string {
  const out = s ? ballsOut(s) : 0, drawn = new Set(s && !waiting ? s.drawn.slice(0, out) : []);
  const last = s?.drawn[out - 1];
  const cell = (n: number) => {
    const mine = spots.includes(n), lit = drawn.has(n), cls = `${mine ? ' mine' : ''}${lit ? ' lit' : ''}${n === last && out < 20 ? ' new' : ''}`;
    return toggle ? `<button class="kn-n${cls}" ${a(toggle(n))}>${n}</button>` : `<span class="kn-n${cls}">${n}</span>`;
  };
  const block = (from: number) => `<div class="kn-block">${Array.from({ length: 40 }, (_, i) => cell(from + i)).join('')}</div>`;
  const left = s ? Math.max(0, (s.nextAt - performance.now()) / 1000) : 0;
  const done = !!s && out >= s.drawn.length;
  const caught = spots.filter((n) => drawn.has(n)).length;
  const t = s?.ticket, pending = t?.last && !done && t.last.game === s!.game ? t.last.paid : 0;
  const result = t?.last && done && t.last.game === s!.game
    ? `<div class="kn-result${t.last.paid ? ' won' : ''}">Caught ${t.last.caught} of ${t.spots.length}${t.last.paid ? ` · won ${$(t.last.paid)}` : ''}</div>` : '';
  const table = spots.length ? (pays[spots.length] ?? []).map((p, c) => (p ? `<div class="kn-pay${c === caught && done ? ' hit' : ''}"><span>Catch ${c}</span><b>${$(p * bet)}</b></div>` : '')).reverse().join('') : '<div class="kn-hint">Mark your numbers</div>';
  return `<div class="kn">
    <div class="kn-board">${block(1)}${block(41)}</div>
    <div class="kn-side">
      <div class="kn-game"><span>Game</span><b>${s ? s.game : '—'}</b></div>
      <div class="kn-clock"><span>${done ? 'Next draw' : 'Drawing'}</span><b>${done ? esc(clock(left)) : `${out} / ${s?.drawn.length ?? 20}`}</b></div>
      <div class="kn-balls">${(s?.drawn.slice(0, out) ?? []).map((n) => `<i class="${!waiting && spots.includes(n) ? 'mine' : ''}">${n}</i>`).join('')}</div>
      ${t && (t.left > 0 || t.last) ? `<div class="kn-ticket">${t.spots.length} spots · ${$(t.bet)} × ${t.draws} · ${t.left} to go${t.won - pending ? ` · won ${$(t.won - pending)}` : ''}</div>` : ''}
      ${result}
      <div class="kn-paytable"><div class="kn-ph">Pays · ${spots.length || '–'} spot${spots.length === 1 ? '' : 's'} · ${$(bet)}</div>${table}</div>
    </div>
  </div>`;
}
