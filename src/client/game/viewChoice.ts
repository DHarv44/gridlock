// Which camera view you're in: third person (the chase view) by default, the one you last chose
// kept on this device across games, and only views the server allows (shared/roomSettings.ts).
import type { RoomSettings } from '../../shared/roomSettings';
import type { ViewMode } from './viewMode';

const KEY = 'gridlock.view';
const ORDER: ViewMode[] = ['top', 'first', 'chase'];
const ALLOWED: Record<ViewMode, keyof RoomSettings> = { top: 'viewTop', first: 'viewFirst', chase: 'viewChase' };

const allowed = (m: ViewMode, s: RoomSettings | null) => !s || s[ALLOWED[m]] !== false;

function saved(): ViewMode | null {
  try { const v = localStorage.getItem(KEY); return ORDER.includes(v as ViewMode) ? v as ViewMode : null; } catch { return null; }
}

export function saveView(m: ViewMode): void {
  try { localStorage.setItem(KEY, m); } catch { /* private window */ }
}

/** The view to be in: `now` if it's allowed, else your saved one, else third person, else any allowed. */
export function pickView(s: RoomSettings | null, now?: ViewMode): ViewMode {
  for (const m of [now, saved(), 'chase' as ViewMode]) if (m && allowed(m, s)) return m;
  return ORDER.find((m) => allowed(m, s)) ?? 'chase';
}

/** The next allowed view after `m` (\ or L3), saved as your choice. */
export function nextAllowedView(m: ViewMode, s: RoomSettings | null): ViewMode {
  let k = ORDER.indexOf(m);
  for (let i = 0; i < ORDER.length; i++) {
    k = (k + 1) % ORDER.length;
    if (allowed(ORDER[k], s)) break;
  }
  const next = ORDER[k];
  saveView(next);
  return next;
}
