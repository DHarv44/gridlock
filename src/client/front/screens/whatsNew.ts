// What's new: the changelog (client/changelog.ts), pinned updates on top then newest first, one update a row; the panel lists
// what changed. Opening it marks everything as seen.
import { CHANGELOG, NEWS } from '../../changelog';
import { card, list } from '../context';
import type { Screen } from '../menu';

const SEEN_KEY = 'gridlock.changelogSeen';
const SHOWN = 24;

function seen(): number {
  try { return Number(localStorage.getItem(SEEN_KEY)) || 0; } catch { return 0; }
}

/** Updates since What's new was last opened (none on a first visit, which has nothing to compare). */
export function unseen(): number {
  try { if (localStorage.getItem(SEEN_KEY) === null) return 0; } catch { return 0; }
  const s = seen();
  return CHANGELOG.filter((e) => e.id > s).length;
}

export function whatsNewScreen(): Screen {
  const before = seen();
  try { localStorage.setItem(SEEN_KEY, String(CHANGELOG[0]?.id ?? 0)); } catch { /* private window */ }
  return {
    title: 'What\'s new',
    rows: () => NEWS.slice(0, SHOWN).map((e) => ({
      label: e.title, sub: `${e.pinned ? 'Pinned · ' : ''}${e.date}${before && e.id > before ? ' · new' : ''}`,
      detail: () => card(e.title, [e.date], list(e.items)),
    })),
  };
}
