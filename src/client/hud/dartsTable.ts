// Darts' table screen around its canvas (hud/dartsCanvas.ts; barTables.ts does pool): before you step
// up, the game, its rules and the stake (if someone's already gathering players at the board, you
// join their game); at the board before it starts, call regulars over, and the host starts it (on
// your own, it's practice, for nothing); playing, Throw; won or lost, again or leave.
import { DARTS_MODES, DARTS_RULES } from '../../shared/games/dartsGame';
import { type DartsFormat, LEGS_TO, ONE_LEG, SETS_TO } from '../../shared/games/dartsMatch';
import { DARTS_OPTS, type DartsMode, type DartsOpt, OPT_NAME } from '../../shared/games/dartsTypes';
import type { YouState } from '../../shared/protocol';
import { type TableSpot, tableTitle } from '../../shared/world/tables';
import { cashLine, type ScreenIn, type TableScreen, type TGroup } from './cardTable';
import { DARTS_FELT, dartsIdle, dartsSync, dartsUi, myThrow, throwDart } from './dartsCanvas';
import { poolUi } from './poolCanvas';
import { money as $, type TableSend } from './tableFelt';
import { awayScreen, stepAwayText, turnClock } from './barAway';

/** The game, rules and match picked on the way to the board (kept while you're about). */
export const dartsPick = { mode: '501' as DartsMode, opts: null as DartsOpt[] | null, format: { ...ONE_LEG } as DartsFormat };
const MAX = 6;

export function dartsJoin(spot: TableSpot, you: YouState, send: TableSend, lo: number, top: number): TableScreen {
  dartsIdle();
  const R = DARTS_RULES[dartsPick.mode];
  const opts = (dartsPick.opts ??= [...R.defaults]);
  const groups: TGroup[] = [
    { name: 'Game', chips: true, btns: DARTS_MODES.map((k) => ({ text: DARTS_RULES[k].name, on: dartsPick.mode === k, act: () => { dartsPick.mode = k; dartsPick.opts = null; } })) },
  ];
  if (R.opts.length) {
    groups.push({ name: 'Rules', chips: true, btns: R.opts.map((o) => ({
      text: OPT_NAME[o], on: opts.includes(o), act: () => { dartsPick.opts = opts.includes(o) ? opts.filter((x) => x !== o) : [...opts, o]; },
    })) });
  }
  // A race to a finish is played in legs, and sets of legs, like the pros: how many of each to win.
  const f = dartsPick.format;
  if (R.legs) {
    groups.push({ name: 'Match', btns: [], selects: [
      { label: f.sets > 1 ? 'Legs a set' : 'Legs', value: f.legs, options: LEGS_TO, set: (v) => { f.legs = v; } },
      { label: 'Sets', value: f.sets, options: SETS_TO, set: (v) => { f.sets = v; } },
    ] });
  }
  groups.push({ name: 'Stake each', btns: [], size: true, slider: { min: lo, max: top, step: lo, value: poolUi.stake, label: (v) => $(v), set: (v) => { poolUi.stake = v; } } });
  return {
    title: tableTitle(spot), sub: `${$(lo)} to ${$(top)} a game`, money: cashLine(you), cash: you.cash, log: [],
    felt: DARTS_FELT, groups,
    primary: {
      text: 'Step up to the oche', price: $(poolUi.stake), off: you.cash + you.bank < lo, key: 'Enter',
      act: () => send({ op: 'sit', table: spot.id, n: poolUi.stake, s: dartsPick.mode, k: opts.map((o) => DARTS_OPTS.indexOf(o)), f: [f.legs, f.sets] }),
    },
  };
}

export function dartsBar(i: ScreenIn): TableScreen {
  const { v, you, send } = i, b = v.bar!;
  dartsSync(v.darts, b, send);
  const base = {
    title: i.title, sub: `${b.variant ?? 'Darts'}${b.practice ? ' · practice' : ` · ${$(b.stake)} each`}${b.pot ? ` · pot ${$(b.pot)}` : ''}`,
    money: cashLine(you), cash: you.cash, log: v.log, felt: DARTS_FELT,
    ...stepAwayText(b), ...turnClock(b),
  };
  const can = you.cash + you.bank, n = b.names.length;
  if (b.waiting) {
    dartsUi.again = false;
    const groups: TGroup[] = [{ name: `At the board · ${n} of ${MAX}`, chips: true, btns: [
      { text: 'Call a regular over', off: n >= MAX || can < b.stake, act: () => send({ op: 'regular' }) },
    ] }];
    if (!b.host) return { ...base, groups, primary: { text: `Waiting for ${b.names[0]} to start`, off: true, act: () => {} } };
    return { ...base, groups, primary: n === 1
      ? { text: 'Practice on your own', sub: 'Free', act: () => send({ op: 'start' }), key: 'Enter' }
      : { text: `Start · ${n} players`, price: $(b.stake), off: can < b.stake, act: () => send({ op: 'start' }), key: 'Enter' } };
  }
  if (b.over) {
    const said = dartsUi.again;
    return { ...base, groups: [], primary: {
      text: said ? 'Waiting on the others' : n === 1 ? 'Practice again' : 'Rematch', ...(n > 1 ? { price: $(b.stake) } : {}),
      off: said || (n > 1 && can < b.stake), act: () => { send({ op: 'again' }); dartsUi.again = true; }, key: 'Enter',
    } };
  }
  dartsUi.again = false;
  const away = awayScreen(base, b, send);
  if (away) return away;
  if (myThrow()) return { ...base, groups: [], primary: { text: dartsUi.meter ? 'Let go' : 'Throw', act: throwDart, key: 'Space' } };
  return { ...base, groups: [], primary: { text: b.busy ? '…' : `${b.names[b.turn]}'s throw`, off: true, act: () => {} } };
}
