// A bar's keno screen up close, in the bar games' box (hud/tableRoom.ts): the monitor (kenoFelt.ts)
// with its eighty numbers to mark by tap, mouse, arrows or the pad (X quick picks, Y clears, the
// bumpers step the bet); along the foot the bet a game, how many games, and Quick pick, Clear and Buy.
// The server draws for the whole bar and pays out (systems/keno.ts); the rules are games/keno.ts.
import { KENO_MAX_SPOTS, kenoQuickPick } from '../../shared/games/keno';
import { TABLES } from '../../shared/packs';
import type { YouState } from '../../shared/protocol';
import { type TableSpot, tableTitle } from '../../shared/world/tables';
import type { NavCmd } from '../game/input';
import { kenoOf } from '../game/kenoState';
import { cashLine, type TableScreen } from './cardTable';
import { kenoFelt } from './kenoFelt';
import { money as $, type Act, type TableSend } from './tableFelt';
import './keno.css';

/** Your ticket being filled in, and the pad's pick on the board (kept while you're about). */
const ui = { spots: [] as number[], bet: 1, draws: 1, cur: 1 };

export function kenoScreen(spot: TableSpot, you: YouState, send: TableSend, a: Act): TableScreen {
  const k = TABLES[spot.spec].keno!, s = kenoOf(spot.id);
  if (!k.bets.includes(ui.bet)) ui.bet = k.bets[0];
  if (!k.draws.includes(ui.draws)) ui.draws = k.draws[0];
  const ticket = s?.ticket && s.ticket.left > 0 ? s.ticket : null;
  const toggle = (n: number) => {
    ui.cur = n;
    if (ticket) return;
    const i = ui.spots.indexOf(n);
    if (i >= 0) ui.spots.splice(i, 1);
    else if (ui.spots.length < KENO_MAX_SPOTS) ui.spots.push(n);
  };
  const quick = () => { if (!ticket) ui.spots = kenoQuickPick(ui.spots.length || 5, Math.random); };
  const clear = () => { if (!ticket) ui.spots = []; };
  const betBy = (d: number) => { if (!ticket) ui.bet = k.bets[Math.max(0, Math.min(k.bets.length - 1, k.bets.indexOf(ui.bet) + d))]; };
  const bet = ticket?.bet ?? ui.bet, draws = ticket?.draws ?? ui.draws, cost = ui.bet * ui.draws;
  // The board's ten columns by eight rows: the arrows wrap along a row; down off its foot leaves it.
  const feltNav = (c: NavCmd): boolean => {
    const i = ui.cur - 1, row = Math.floor(i / 10), col = i % 10;
    switch (c) {
      case 'ok': toggle(ui.cur); return true;
      case 'use': quick(); return true;
      case 'turn': clear(); return true;
      case 'zoomIn': betBy(1); return true;
      case 'zoomOut': betBy(-1); return true;
      case 'left': ui.cur = row * 10 + ((col + 9) % 10) + 1; return true;
      case 'right': ui.cur = row * 10 + ((col + 1) % 10) + 1; return true;
      case 'up': if (row) ui.cur -= 10; return true;
      case 'down': if (row === 7) return false; ui.cur += 10; return true;
      default: return false;
    }
  };
  return {
    title: tableTitle(spot), sub: `${$(k.bets[0])} to ${$(k.bets[k.bets.length - 1])} a game · a draw every ${k.every} seconds`,
    money: cashLine(you), cash: you.cash, log: [], leaveText: 'Step away',
    felt: kenoFelt({ s, spots: ticket ? ticket.spots : ui.spots, mark: ticket ? null : (n) => a(() => toggle(n)), cur: ui.cur, pays: k.pays, bet, draws }),
    groups: [
      { name: 'Bet a game', chips: true, btns: k.bets.map((v) => ({ text: $(v), on: v === bet, off: !!ticket, act: () => { ui.bet = v; } })) },
      { name: 'Games', chips: true, btns: k.draws.map((v) => ({ text: String(v), on: v === draws, off: !!ticket, act: () => { ui.draws = v; } })) },
    ],
    bar: [
      { text: 'Quick pick', off: !!ticket, key: 'KeyQ', act: quick },
      { text: 'Clear', off: !!ticket || !ui.spots.length, key: 'KeyC', act: clear },
      ticket
        ? { text: 'Ticket in play', sub: `${ticket.left} game${ticket.left === 1 ? '' : 's'} to go`, tone: 'go', off: true, act: () => {} }
        : { text: 'Buy ticket', price: $(cost), tone: 'go', off: !ui.spots.length || you.cash + you.bank < cost,
          act: () => send({ op: 'knBuy', table: spot.id, k: [...ui.spots], n: ui.bet, m: ui.draws }) },
    ],
    feltNav,
  };
}
