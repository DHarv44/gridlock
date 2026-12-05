// Which way up the radar is (hud/minimap.ts): by default it turns with you, the way you're facing
// at the top, on foot and driving; the setting holds it north-up instead. Kept on this device; the
// pause menu and the front end's Settings list the same row. The big map is always north-up.

export const RADAR_NORTH_KEY = 'gridlock.radarNorthUp';

let cached: boolean | null = null;

/** The radar is held north-up (the setting), not turned with you (the default). */
export function radarNorthUp(): boolean {
  if (cached !== null) return cached;
  try { cached = localStorage.getItem(RADAR_NORTH_KEY) === 'on'; } catch { cached = false; }
  return cached;
}

export function setRadarNorthUp(on: boolean): void {
  cached = on;
  try { if (on) localStorage.setItem(RADAR_NORTH_KEY, 'on'); else localStorage.removeItem(RADAR_NORTH_KEY); } catch { /* private window */ }
}

/** The setting's row, for the menus. */
export const RADAR_LABEL = 'Radar turns with you';
export const RADAR_ABOUT = 'On, the radar turns as you do, so the way you\'re facing is always at the top. Off, north stays at the top. The big map always has north at the top.';
