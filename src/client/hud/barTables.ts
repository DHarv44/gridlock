// Pool and darts on the table screen (server systems/barGames.ts runs the match): the table or board
// on its own canvas (poolCanvas.ts, dartsCanvas.ts), the moves along the foot. Before you sit: the
// stake, and at pool the game (eight-ball or nine-ball). Sat on your own: take on one of the regulars,
// or wait for another player to walk up and challenge you. Playing: aim and power for a shot (english
// on the cue ball's face on the table), a push out after the nine-ball break; Throw for a dart. Won or
// lost: again, or leave.
import { POOL_KINDS, POOL_RULES } from '../../shared/games/poolGames';
import { TABLES } from '../../shared/packs';
import type { YouState } from '../../shared/protocol';
import type { TableSpot } from '../../shared/world/tables';
import { cashLine, type ScreenIn, type TableScreen, type TGroup } from './cardTable';
import { DARTS_FELT, dartsIdle, dartsSync, dartsUi, myThrow, throwDart } from './dartsCanvas';
import { myShot, myTurn, POOL_FELT, poolIdle, poolSync, poolUi, replaying, shoot } from './poolCanvas';
import { money as $, type TableSend } from './tableFelt';
import { shuffleBar, shuffleJoin } from './shuffleTable';

export const isBarGame = (game: string) => game === 'pool' || game === 'darts' || game === 'shuffleboard';
export const barStakes = (spot: TableSpot) => { const [lo, hi] = TABLES[spot.spec].stakes; return `${$(lo)} to ${$(hi)} a game`; };

/** Before you sit down: how much a game, and which. Someone waiting there already sets their own. */
export function barJoin(spot: TableSpot, you: YouState, send: TableSend): TableScreen {
  const spec = TABLES[spot.spec], [lo, hi] = spec.stakes, can = you.cash + you.bank;
  const top = Math.max(lo, Math.min(hi, can));
  if (poolUi.stake < lo || poolUi.stake > top) poolUi.stake = Math.min(top, Math.max(lo, lo * 5));
  if (spec.game === 'shuffleboard') return shuffleJoin(spot, you, send, lo, top);
  const pool = spec.game === 'pool';
  if (pool) poolIdle(); else dartsIdle();
  const groups: TGroup[] = [{ name: 'Stake a side', btns: [], size: true, slider: { min: lo, max: top, step: lo, value: poolUi.stake, label: (v) => $(v), set: (v) => { poolUi.stake = v; } } }];
  if (pool) groups.unshift({ name: 'Game', chips: true, btns: POOL_KINDS.map((k) => ({ text: POOL_RULES[k].name, on: poolUi.game === k, act: () => { poolUi.game = k; } })) });
  return {
    title: spot.name, sub: barStakes(spot), money: cashLine(you), cash: you.cash, log: [],
    felt: pool ? POOL_FELT : DARTS_FELT,
    groups,
    primary: { text: pool ? 'Rack \'em' : 'Step up to the oche', price: $(poolUi.stake), off: can < lo, act: () => send({ op: 'sit', table: spot.id, n: poolUi.stake, ...(pool ? { s: poolUi.game } : {}) }), key: 'Enter' },
  };
}

export function barScreen(i: ScreenIn): TableScreen {
  const { v, you, send } = i, b = v.bar!;
  if (v.game === 'shuffleboard') return shuffleBar(i);
  const pool = v.game === 'pool';
  if (pool) poolSync(v.pool, b, send); else dartsSync(v.darts, b, send);
  const base = {
    // (What a shot did waits for its replay to finish.)
    title: i.title, sub: `${b.variant ? `${b.variant} · ` : ''}${$(b.stake)} a side${b.pot ? ` · pot ${$(b.pot)}` : ''}`, money: cashLine(you), cash: you.cash,
    log: pool && replaying() ? v.log.slice(0, -1) : v.log,
    felt: pool ? POOL_FELT : DARTS_FELT,
    ...(!b.waiting && !b.over && b.pot ? { leaveWarn: `Walking away forfeits the ${$(b.pot)} pot` } : {}),
  };
  const can = you.cash + you.bank;
  if (b.waiting) {
    poolUi.seen = -1; poolUi.again = dartsUi.again = false;
    return { ...base, groups: [], primary: { text: 'Play a regular', price: $(b.stake), off: can < b.stake, act: () => send({ op: 'regular' }), key: 'Enter' } };
  }
  if (b.over) {
    const said = pool ? poolUi.again : dartsUi.again;
    const again = () => { send({ op: 'again' }); if (pool) poolUi.again = true; else dartsUi.again = true; };
    return { ...base, groups: [], primary: { text: said ? `Waiting on ${b.names[1 - b.you]}` : 'Play again', price: $(b.stake), off: said || can < b.stake, act: again, key: 'Enter' } };
  }
  poolUi.again = dartsUi.again = false;
  const theirs = { text: b.busy ? '…' : `${b.names[b.turn]}'s ${pool ? 'shot' : 'throw'}`, off: true, act: () => {} };
  if (!pool) return { ...base, groups: [], primary: myThrow() ? { text: dartsUi.meter ? 'Let go' : 'Throw', act: throwDart, key: 'Space' } : theirs };
  // After the other side's push out: take the table as it lies, or hand it back.
  if (myTurn() && v.pool?.push === 'choose') {
    return { ...base, groups: [{ name: 'Push out', chips: true, btns: [{ text: 'Hand it back', act: () => send({ op: 'take', n: 0 }) }] }],
      primary: { text: 'Take the shot', act: () => send({ op: 'take', n: 1 }), key: 'Enter' } };
  }
  if (!myShot()) return { ...base, groups: [], primary: theirs };
  const turn = (d: number) => () => { poolUi.aim += d; poolUi.locked = true; };
  const groups: TGroup[] = [
    { name: 'Aim', chips: true, btns: [
      { text: '⟲', act: turn(-Math.PI / 36) }, { text: '◀', act: turn(-Math.PI / 720) },
      { text: '▶', act: turn(Math.PI / 720) }, { text: '⟳', act: turn(Math.PI / 36) },
    ] },
  ];
  if (v.pool?.push === 'may') groups.push({ name: 'After the break', chips: true, btns: [{ text: 'Push out', on: poolUi.push, act: () => { poolUi.push = !poolUi.push; } }] });
  groups.push({ name: 'Power', btns: [], size: true, slider: { min: 3, max: 100, step: 1, value: Math.round(poolUi.power * 100), label: (p) => `${p}%`, set: (p) => { poolUi.power = p / 100; } } });
  const calling = !!v.pool?.call && poolUi.call < 0;
  return { ...base, groups, primary: { text: calling ? 'Call a pocket' : poolUi.push ? 'Push out' : 'Shoot', off: !!poolUi.drag || calling, act: shoot, key: 'Space' } };
}
