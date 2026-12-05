// Stepping away from a bar match (server systems/barClock.ts), on the pool, darts and shuffleboard
// screens: mid-match, getting up steps away (your seat's held, your turns on the clock); stepped away,
// sit back down or forfeit. Whose turn it is and the seconds they've got, on the line under the title.
import type { BarMatchView } from '../../shared/protocol';
import type { TableScreen } from './cardTable';
import { money as $, type TableSend } from './tableFelt';

/** When each match view came in: its clock counts down from then. */
const came = new WeakMap<BarMatchView, number>();
export const barSeen = (b: BarMatchView) => { if (!came.has(b)) came.set(b, performance.now()); };

const mid = (b: BarMatchView) => !b.waiting && !b.over && !b.practice;

/** Mid-match, getting up is stepping away. */
export const stepAwayText = (b: BarMatchView) => (mid(b) ? { leaveText: 'Step away' } : {});

/** Who's up and how long they've got, for the line under the title (nothing while a shot plays out). */
export function turnClock(b: BarMatchView): string {
  if (b.clock === undefined || b.busy || !mid(b)) return '';
  barSeen(b);
  const left = Math.max(0, Math.ceil(b.clock - (performance.now() - came.get(b)!) / 1000));
  const who = b.turn === b.you ? 'Your turn' : `${b.names[b.turn]}${b.away?.[b.turn] ? ' (away)' : ''}`;
  return ` · ${who}: ${left}s`;
}

/** Stepped away: the screen to sit back down at (or forfeit); null when you're playing. */
export function awayScreen(base: Omit<TableScreen, 'groups' | 'primary'>, b: BarMatchView, send: TableSend): TableScreen | null {
  if (!b.away?.[b.you] || !mid(b)) return null;
  return {
    ...base,
    groups: [{ name: 'Stepped away', chips: true, btns: [{ text: b.pot ? `Forfeit the ${$(b.pot)} pot` : 'Forfeit', act: () => send({ op: 'forfeit' }) }] }],
    primary: { text: 'Sit back down', act: () => send({ op: 'back' }), key: 'Enter' },
  };
}
