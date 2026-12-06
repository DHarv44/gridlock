// Roadmap: what's coming to the game (src/client/roadmap.ts), beside What's new. What's being worked
// on now, then what's planned, each its own group; every item a row with its line under it, and its
// card in the panel beside the menu.
import { ROADMAP } from '../../roadmap';
import { card } from '../context';
import type { Row, Screen } from '../menu';

export function roadmapScreen(): Screen {
  return {
    title: 'Roadmap',
    rows: () => ROADMAP.flatMap((g) => g.items.map((it, i): Row => ({
      label: it.title, sub: it.line, ...(i === 0 ? { group: g.state } : {}),
      detail: () => card(it.title, [g.state, it.line]),
    }))),
  };
}

/** The Roadmap row's line on the main screen: how many items it has. */
export function roadmapSub(): string {
  const n = (s: string) => ROADMAP.filter((g) => g.state === s).reduce((t, g) => t + g.items.length, 0);
  return `${n('In progress')} in progress, ${n('Planned')} planned`;
}
