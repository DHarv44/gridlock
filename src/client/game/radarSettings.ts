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

/** Facing of the character, seat or vehicle, regardless of walking direction.
 *  Used only for the street-level minimap; top-down stays north-up. */
export function radarFacing(body: { vid: number; angle: number }, fpYaw: number, seatAngle?: number): number {
  return body.vid ? body.angle : seatAngle ?? fpYaw;
}

/** The setting's row, for the menus. */
export const RADAR_LABEL = 'Radar turns with you';
export const RADAR_ABOUT = 'On, the radar turns with the direction you or your vehicle faces in first- and third-person views, even while strafing. Off, north stays at the top. Looking down on the city, and on the big map, north is always at the top.';
