// A zoo's office, in the bar games' box (hud/tableRoom.ts; docs/ZOO.md). The plan of the grounds is
// on the left (hud/zooPlan.ts). On the right: for sale, the price and a buy button. For its owner,
// the ticket price (with the visitors a day it would bring, shared/zoo/attendance.ts) and the till
// to collect. Today's and yesterday's books run along the foot. Anyone can look in; the server
// (game/zoo/zooBook.ts) decides who can change what.
import type { YouState } from '../../shared/protocol';
import type { City } from '../../shared/world/cityTypes';
import { feedBill, perDay } from '../../shared/zoo/attendance';
import { wageBill } from '../../shared/zoo/staff';
import { standWages } from '../../shared/zoo/stands';
import type { ZooDay } from '../../shared/zoo/view';
import { zooOf, zooSpecOf } from '../game/zooState';
import { cashLine, type TableScreen } from './cardTable';
import { money as $ } from './tableFelt';
import { penGroups, type PenSend } from './zooPenPanel';
import { showPlan, ZOO_FELT } from './zooPlan';
import { staffGroups } from './zooStaffPanel';
import { standGroups } from './zooStandPanel';

export type ZooSend = (op: 'buy' | 'ticket' | 'collect', n?: number) => void;

/** The ticket price being set (kept while the office is open), per zoo. */
const ui = { g: -1, ticket: -1 };

const day = (name: string, d: ZooDay, owned: boolean) =>
  `${name}: ${d.visitors.toLocaleString('en-US')} visitors` + (owned ? ` · ${$(d.takings)} taken` + (d.stands ? ` · ${$(d.stands)} at the stands` : '') + (d.feed ? ` · feed ${$(d.feed)}` : '') + (d.wages ? ` · wages ${$(d.wages)}` : '') : '');

export function zooOffice(city: City, g: number, name: string, you: YouState, send: ZooSend, sendPen: PenSend): TableScreen {
  const spec = zooSpecOf(city, g)!, v = zooOf(g);
  showPlan(city, g);
  if (ui.g !== g || ui.ticket < 0) { ui.g = g; ui.ticket = v?.ticket ?? spec.ticket.start; }
  const [open, close] = spec.hours, hrs = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? 'am' : 'pm'}`;
  const base: TableScreen = {
    title: `${name} · Office`, sub: `Open ${hrs(open)} to ${hrs(close)} · ${v?.owner ? `owned by ${v.mine ? 'you' : v.owner}` : `for sale, ${$(spec.price)}`}`,
    money: cashLine(you), cash: you.cash, felt: ZOO_FELT, groups: [], leaveText: 'Step away',
    log: v ? [day('Today', v.today, !!v.owner), ...(v.yesterday ? [day('Yesterday', v.yesterday, !!v.owner)] : [])] : [],
  };
  if (!v) return base;
  if (!v.owner) {
    return { ...base, primary: { text: 'Buy the zoo', price: $(spec.price), off: you.cash + you.bank < spec.price, act: () => send('buy') } };
  }
  if (!v.mine) return base;
  const stands = v.stands ?? [], a = Math.round(perDay(spec, v.pens, ui.ticket, stands)), feed = feedBill(spec, v.pens);
  const money = Math.max(0, v.till) + you.cash + you.bank;
  return {
    ...base,
    groups: [
      ...penGroups(spec, v.pens, v.care, money, sendPen),
      ...standGroups(spec, stands, money, (slot, id) => sendPen('stand', slot, id)),
      ...staffGroups(spec, v.staff, v.pens, v.till, (job, n) => sendPen('staff', 0, job, n)),
      { name: 'Gate', btns: [{ text: `Charge ${$(ui.ticket)}`, sub: ui.ticket === v.ticket ? 'the price now' : `now ${$(v.ticket)}`, off: ui.ticket === v.ticket, act: () => send('ticket', ui.ticket) }],
        slider: { min: 0, max: spec.ticket.max, step: 1, value: ui.ticket, label: (n) => `${$(n)} a ticket · about ${Math.round(perDay(spec, v.pens, n, stands)).toLocaleString('en-US')} a day`, set: (n) => { ui.ticket = n; } } },
      { name: 'Books', btns: [
        { text: `About ${a.toLocaleString('en-US')} visitors a day`, sub: `${$(a * ui.ticket)} at the gate · feed ${$(feed)} and wages ${$(wageBill(spec, v.staff) + standWages(spec, stands))} a day`, off: true, act: () => {} },
      ] },
    ],
    primary: v.till > 0
      ? { text: 'Collect the till', price: $(v.till), act: () => send('collect') }
      : { text: v.till < 0 ? `The till owes ${$(-v.till)} for feed` : 'The till is empty', off: true, act: () => {} },
  };
}
