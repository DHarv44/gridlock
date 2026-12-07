// Newest updates first. Earlier entries are preserved byte-for-byte in changelogHistory.ts.
import { CHANGELOG as HISTORY, type ChangeEntry } from './changelogHistory';
export * from './changelogHistory';

export const CHANGELOG: ChangeEntry[] = [
  { id: 515, date: '2026-12-07', title: 'Safer connections and more reliable character saves', items: [
    'A broken connection no longer takes down other games. Severely backed-up connections disconnect instead of silently losing updates.',
    'Busy servers limit how many games can start at once, while players can still join games that are already running.',
    'Older character imports can retry after a storage failure. Horse equipment and grooming kits stay with your character between games.',
  ] },
  ...HISTORY,
];
