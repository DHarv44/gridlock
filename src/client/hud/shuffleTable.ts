// Shuffleboard's table screen around its canvas (hud/shuffleCanvas.ts; barTables.ts does pool and
// darts): before you step up, the stake; sat on your own, a regular or wait for a challenger; your
// throw, where you let go from and the aim (the mouse does both on the board too) and Slide; won or
// lost, again or leave.
import type { YouState } from '../../shared/protocol';
import type { TableSpot } from '../../shared/world/tables';
import { cashLine, type ScreenIn, type TableScreen, type TGroup } from './cardTable';
import { poolUi } from './poolCanvas';
import { myThrow, nudge, replaying, SHUFFLE_FELT, shuffleIdle, shuffleSync, shuffleUi, slideWeight, turnAim } from './shuffleCanvas';
import { money as $, type TableSend } from './tableFelt';

export function shuffleJoin(spot: TableSpot, you: YouState, send: TableSend, lo: number, top: number): TableScreen {
  shuffleIdle();
  return {
    title: spot.name, sub: `${$(lo)} to ${$(top)} a game · first to 15`, money: cashLine(you), cash: you.cash, log: [],
    felt: SHUFFLE_FELT,
    groups: [{ name: 'Stake a side', btns: [], size: true, slider: { min: lo, max: top, step: lo, value: poolUi.stake, label: (v) => $(v), set: (v) => { poolUi.stake = v; } } }],
    primary: { text: 'Grab the weights', price: $(poolUi.stake), off: you.cash + you.bank < lo, act: () => send({ op: 'sit', table: spot.id, n: poolUi.stake }), key: 'Enter' },
  };
}

export function shuffleBar(i: ScreenIn): TableScreen {
  const { v, you, send } = i, b = v.bar!;
  shuffleSync(v.shuffle, b, send);
  const base = {
    title: i.title, sub: `${$(b.stake)} a side${b.pot ? ` · pot ${$(b.pot)}` : ''}`, money: cashLine(you), cash: you.cash,
    // (What a slide did waits for its replay to finish.)
    log: replaying() ? v.log.slice(0, -1) : v.log,
    felt: SHUFFLE_FELT,
    ...(!b.waiting && !b.over && b.pot ? { leaveWarn: `Walking away forfeits the ${$(b.pot)} pot` } : {}),
  };
  const can = you.cash + you.bank;
  if (b.waiting) {
    shuffleUi.again = false;
    return { ...base, groups: [], primary: { text: 'Play a regular', price: $(b.stake), off: can < b.stake, act: () => send({ op: 'regular' }), key: 'Enter' } };
  }
  if (b.over) {
    const said = shuffleUi.again;
    return { ...base, groups: [], primary: { text: said ? `Waiting on ${b.names[1 - b.you]}` : 'Play again', price: $(b.stake), off: said || can < b.stake, act: () => { send({ op: 'again' }); shuffleUi.again = true; }, key: 'Enter' } };
  }
  shuffleUi.again = false;
  if (!myThrow()) return { ...base, groups: [], primary: { text: b.busy || replaying() ? '…' : `${b.names[b.turn]}'s throw`, off: true, act: () => {} } };
  const groups: TGroup[] = [
    { name: 'Let go from', chips: true, btns: [{ text: '▲', act: () => nudge(-0.02) }, { text: '▼', act: () => nudge(0.02) }] },
    { name: 'Aim', chips: true, btns: [
      { text: '⟲', act: () => turnAim(-0.02) }, { text: '◀', act: () => turnAim(-0.003) },
      { text: '▶', act: () => turnAim(0.003) }, { text: '⟳', act: () => turnAim(0.02) },
    ] },
  ];
  return { ...base, groups, primary: { text: shuffleUi.meter ? 'Let go' : 'Slide', act: slideWeight, key: 'Space' } };
}
