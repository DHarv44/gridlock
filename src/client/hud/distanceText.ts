// How far something is, written the same wherever the HUD shows it (the compass bar, hud/compass.ts;
// the objective badge, hud/objectiveBadge.ts): to the nearest 5 m close by, 10 m past 100 m, then
// kilometers (a decimal under 10 km).
export function distanceText(m: number): string {
  if (m >= 1000) return `${(m / 1000).toFixed(m >= 10000 ? 0 : 1)} km`;
  const step = m < 100 ? 5 : 10;
  return `${Math.max(5, Math.round(m / step) * step)} m`;
}
