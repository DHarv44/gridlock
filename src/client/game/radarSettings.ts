// Which way up the radar is (hud/minimap.ts): by default it turns with you, the way you're facing
// at the top, on foot and driving, in the chase and first-person views (the top-down view keeps it
// north-up: game.ts); the setting holds it north-up instead. Kept on this device; the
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

/** Slower than this (m/s) on foot, you're standing: the radar holds the way you were last going. */
const MOVING = 0.6;

/** What the radar turns with: in a vehicle, the way it points; on foot, the way you're walking or
 *  running (held while you stand), never where you aim, so a gunfight doesn't swing it about. */
export class RadarHeading {
  private last: number | null = null;

  of(o: { vid: number; angle: number; vx: number; vy: number }): number {
    if (o.vid || this.last === null) this.last = o.angle;
    if (!o.vid && Math.hypot(o.vx, o.vy) > MOVING) this.last = Math.atan2(o.vy, o.vx);
    return this.last;
  }
}

/** The setting's row, for the menus. */
export const RADAR_LABEL = 'Radar turns with you';
export const RADAR_ABOUT = 'On, the radar turns as you do in the street-level views, so the way you\'re going is always at the top. Off, north stays at the top. Looking down on the city, and on the big map, north is always at the top.';
