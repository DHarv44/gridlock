// Pool on the table screen (server systems/barGames.ts runs the match; darts: dartsTable.ts,
// shuffleboard: shuffleTable.ts): the table on its own canvas (poolCanvas.ts), the moves along the
// foot. Before you sit: the stake and the game (eight-ball or nine-ball). Sat on your own: take on one
// of the regulars, or wait for another player to walk up and challenge you. Playing: aim and power for
// a shot (english on the cue ball's face on the table), a push out after the nine-ball break; step
// away and back (barAway.ts). Won or lost: again, or leave.
import { POOL_KINDS, POOL_RULES } from '../../shared/games/poolGames';
import { TABLES } from '../../shared/packs';
import type { YouState } from '../../shared/protocol';
import { type TableSpot, tableTitle } from '../../shared/world/tables';
import { cashLine, type ScreenIn, type TableScreen, type TGroup } from './cardTable';
import { dartsBar, dartsJoin } from './dartsTable';
import { myShot, myTurn, POOL_FELT, poolIdle, poolSync, poolUi, replaying, shoot } from './poolCanvas';
import { money as $, type TableSend } from './tableFelt';
import { shuffleBar, shuffleJoin } from './shuffleTable';
import { awayScreen, stepAwayText, turnClock } from './barAway';

export const isBarGame = (game: string) => game === 'pool' || game === 'darts' || game === 'shuffleboard';
export const barStakes = (spot: TableSpot) => { const [lo, hi] = TABLES[spot.spec].stakes; return `${$(lo)} to ${$(hi)} a game`; };

/** Before you sit down: how much a game, and which. Someone waiting there already sets their own. */
export function barJoin(spot: TableSpot, you: YouState, send: TableSend): TableScreen {
  const spec = TABLES[spot.spec], [lo, hi] = spec.stakes, can = you.cash + you.bank;
  const top = Math.max(lo, Math.min(hi, can));
  if (poolUi.stake < lo || poolUi.stake > top) poolUi.stake = Math.min(top, Math.max(lo, lo * 5));
  if (spec.game === 'shuffleboard') return shuffleJoin(spot, you, send, lo, top);
  if (spec.game === 'darts') return dartsJoin(spot, you, send, lo, top);
  poolIdle();
  const groups: TGroup[] = [
    { name: 'Game', chips: true, btns: POOL_KINDS.map((k) => ({ text: POOL_RULES[k].name, on: poolUi.game === k, act: () => { poolUi.game = k; } })) },
    { name: 'Stake a side', btns: [], size: true, slider: { min: lo, max: top, step: lo, value: poolUi.stake, label: (v) => $(v), set: (v) => { poolUi.stake = v; } } },
  ];
  return {
    title: tableTitle(spot), sub: barStakes(spot), money: cashLine(you), cash: you.cash, log: [],
    felt: POOL_FELT,
    groups,
    primary: { text: 'Rack \'em', price: $(poolUi.stake), off: can < lo, act: () => send({ op: 'sit', table: spot.id, n: poolUi.stake, s: poolUi.game }), key: 'Enter' },
  };
}

export function barScreen(i: ScreenIn): TableScreen {
  const { v, you, send } = i, b = v.bar!;
  if (v.game === 'shuffleboard') return shuffleBar(i);
  if (v.game === 'darts') return dartsBar(i);
  poolSync(v.pool, b, send);
  const base = {
    // (What a shot did waits for its replay to finish.)
    title: i.title, sub: `${b.variant ? `${b.variant} · ` : ''}${$(b.stake)} a side${b.pot ? ` · pot ${$(b.pot)}` : ''}`, money: cashLine(you), cash: you.cash,
    log: replaying() ? v.log.slice(0, -1) : v.log,
    felt: POOL_FELT,
    ...stepAwayText(b), ...turnClock(b),
  };
  const can = you.cash + you.bank;
  if (b.waiting) {
    poolUi.seen = -1; poolUi.again = false;
    return { ...base, groups: [], primary: { text: 'Play a regular', price: $(b.stake), off: can < b.stake, act: () => send({ op: 'regular' }), key: 'Enter' } };
  }
  if (b.over) {
    const said = poolUi.again;
    const again = () => { send({ op: 'again' }); poolUi.again = true; };
    return { ...base, groups: [], primary: { text: said ? `Waiting on ${b.names[1 - b.you]}` : 'Rematch', price: $(b.stake), off: said || can < b.stake, act: again, key: 'Enter' } };
  }
  poolUi.again = false;
  const away = awayScreen(base, b, send);
  if (away) return away;
  const theirs ={ text: b.busy ? '…' : `${b.names[b.turn]}'s shot`, off: true, act: () => {} };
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
