/** Display preferences only. Simulation and network values stay in meters, seconds and kilograms. */
export type UnitSystem = 'us' | 'metric';
const KEY = 'gridlock.units';
const FOOT = 0.3048, MILE = 1609.344, POUND = 0.45359237;
let system: UnitSystem = 'us';
try { if (localStorage.getItem(KEY) === 'metric') system = 'metric'; } catch { /* session only */ }

export const unitSystem = (): UnitSystem => system;
export function setUnitSystem(value: UnitSystem): void {
  system = value;
  try { localStorage.setItem(KEY, value); } catch { /* session only */ }
}

export const speedUnit = () => system === 'us' ? 'mph' : 'km/h';
export const displaySpeed = (mps: number) => system === 'us' ? mps * 3600 / MILE : mps * 3.6;
export const speedText = (mps: number) => `${Math.round(displaySpeed(mps))} ${speedUnit()}`;

export const lengthText = (meters: number, digits = 0) => system === 'us'
  ? `${(meters / FOOT).toFixed(digits)} ft` : `${meters.toFixed(digits)} m`;
export const weightText = (kg: number) => system === 'us' ? `${+(kg / POUND).toFixed(2)} lb` : `${kg} kg`;
export const areaText = (sqm: number) => system === 'us'
  ? `${Math.round(sqm / (FOOT * FOOT)).toLocaleString('en-US')} ft²` : `${sqm} m²`;

/** Compass and waypoint labels round nearby distances so they stay legible while driving. */
export function distanceText(meters: number): string {
  if (system === 'us') {
    if (meters >= MILE / 10) return `${(meters / MILE).toFixed(meters < 10 * MILE ? 1 : 0)} mi`;
    const feet = meters / FOOT, step = feet < 100 ? 5 : 10;
    return `${Math.max(5, Math.round(feet / step) * step)} ft`;
  }
  if (meters >= 1000) return `${(meters / 1000).toFixed(meters < 10000 ? 1 : 0)} km`;
  const step = meters < 100 ? 5 : 10;
  return `${Math.max(5, Math.round(meters / step) * step)} m`;
}
