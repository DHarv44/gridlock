// The compass bar's settings (hud/compass.ts), kept on this device across games: whether it shows,
// and which kinds of marker sit on it. The pause menu and the front end's Settings list the same
// rows, so a change in one is in the other.
import type { MapGroup } from '../../shared/packs/types';
import { GROUPS } from '../hud/mapLegendRows';

/** What can sit on the bar: your waypoint, mission objectives and story starts, other players, and
 *  the map's places by their legend group. */
export type CompassKind = 'waypoint' | 'mission' | 'players' | MapGroup;

export interface CompassPrefs { on: boolean; hide: CompassKind[] }

const KEY = 'gridlock.compass';
/** Places show by group; off until chosen, but for the ones you'd steer by. */
const PLACES_ON: MapGroup[] = ['shops', 'money', 'services'];

let prefs: CompassPrefs | null = null;

export function compassPrefs(): CompassPrefs {
  if (prefs) return prefs;
  let raw: Partial<CompassPrefs> | null = null;
  try { raw = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* private window, or not ours */ }
  const hide = Array.isArray(raw?.hide) ? raw!.hide.filter((k): k is CompassKind => typeof k === 'string')
    : GROUPS.map(([g]) => g).filter((g) => !PLACES_ON.includes(g) && g !== 'people');
  return prefs = { on: raw?.on !== false, hide };
}

function save(p: CompassPrefs): void {
  prefs = p;
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* private window */ }
}

export const compassShows = (kind: CompassKind): boolean => !compassPrefs().hide.includes(kind);

export function setCompassOn(on: boolean): void { save({ ...compassPrefs(), on }); }

/** The bar on, with the markers it starts with. */
export function resetCompass(): void {
  prefs = null;
  try { localStorage.removeItem(KEY); } catch { /* private window */ }
}

export function toggleCompassKind(kind: CompassKind): void {
  const p = compassPrefs();
  save({ ...p, hide: p.hide.includes(kind) ? p.hide.filter((k) => k !== kind) : [...p.hide, kind] });
}

/** The settings rows: the bar, then each kind of marker (the map's groups by the legend's names;
 *  its People group is the players row). */
export function compassRows(): { kind: CompassKind | null; label: string; about: string; on: () => boolean; flip: () => void }[] {
  const kinds: [CompassKind, string, string][] = [
    ['waypoint', 'Waypoint', 'Your map waypoint, and the waypoints of players riding with you.'],
    ['mission', 'Missions', 'Your job\'s objective and where story missions start.'],
    ['players', 'Other players', 'Everyone else in the game, in their color.'],
    ...GROUPS.filter(([g]) => g !== 'people').map(([g, name]): [CompassKind, string, string] => [g, name, `Places on the map under ${name}.`]),
  ];
  return [
    { kind: null, label: 'Compass', about: 'A compass along the top of the screen in first and third person.', on: () => compassPrefs().on, flip: () => setCompassOn(!compassPrefs().on) },
    ...kinds.map(([kind, label, about]) => ({ kind, label, about, on: () => compassShows(kind), flip: () => toggleCompassKind(kind) })),
  ];
}
