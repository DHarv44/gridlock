// Daylight through the year (shared/calendar.ts): when the sun rises and sets at the universe's
// latitude (SkySpec.latitude, the star map's too) on a day `yearT` of the way through the year.
// Later sunrise and earlier sunset in winter, the reverse in summer; even at the equinoxes. The
// client lights the city by it (render/scene.ts: the clock's hour as a "sun hour", 6 at sunrise
// and 18 at sunset, so the light, the lamps and the night sky all keep the sun's own hours).

const DEG = Math.PI / 180;
/** The earth's tilt, and how far before 1 January the winter solstice falls (of a year). */
const TILT = 23.44;
export const SOLSTICE = 11 / 365;
/** The spring equinox (of a year from 1 January): even day and night, where nothing sets the date. */
export const EQUINOX = 79 / 365;

/** Sunrise and sunset (hours) at `latitude` (degrees north), `yearT` through the year. */
export function daylight(yearT: number, latitude: number): { rise: number; set: number } {
  const dec = -TILT * DEG * Math.cos(2 * Math.PI * (yearT + SOLSTICE));
  const c = -Math.tan(latitude * DEG) * Math.tan(dec);
  // Polar day or night never comes to a city; kept to a sliver of either.
  const half = Math.acos(Math.max(-0.97, Math.min(0.97, c))) / Math.PI * 12;
  return { rise: 12 - half, set: 12 + half };
}

/** The clock's `hour` (0-24) as the sun keeps it: 6 at sunrise, 12 at noon, 18 at sunset, back to
 *  6 the next sunrise (past 24, wrapped). The day's hours stretch or squeeze to fit. */
export function sunHour(hour: number, rise: number, set: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h >= rise && h < set) return 6 + ((h - rise) / (set - rise)) * 12;
  const night = 24 - (set - rise), since = h >= set ? h - set : h + 24 - set;
  const s = 18 + (since / night) * 12;
  return s >= 24 ? s - 24 : s;
}
