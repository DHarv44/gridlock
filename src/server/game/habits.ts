// Habits (PLAN M1): most residents have a place near home they stop by (the diner, the corner
// store, the bar) and the hour of the day they go, clear of their shift and their commute. It's the
// same every day, so you learn where to find someone. Worked out once from who they are and saved
// with them; their schedule (census.ts scheduledLot) sends them there for the hour.
import { PROPERTIES } from '../../shared/packs';
import type { City } from '../../shared/world/cityTypes';
import type { Census, Resident } from './census';
import { outAlone } from './census';
import { homeless } from './campCensus';
import { setOutings } from './outings';

/** How long they stay (game minutes). */
export const HABIT_MINUTES = 60;
/** The hours a habit can start, and how far from home its place may be (m). */
const HOURS = [7, 10, 12, 16, 18, 20];
const REACH = 600;
/** The share who keep to themselves. */
const HOMEBODIES = 0.3;

const hash = (n: number) => { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; return (Math.imul(h, 0xc2b2ae35) ^ (h >>> 16)) >>> 0; };

// Only static geography is shared. Work hours and decisions stay personal.
const geography = new WeakMap<City, { places: City['properties']; nearby: Map<number, number[]> }>();

/** Gives everyone not yet settled a habit (or none: `haunt` null). */
export function setHabits(city: City, census: Census, people = census.residents): void {
  let cached = geography.get(city);
  if (!cached) {
    cached = { places: city.properties.filter(p => PROPERTIES[p.spec].kind === 'business'), nearby: new Map() };
    geography.set(city, cached);
  }
  const { places, nearby } = cached;
  if (!places.length) { setOutings(city, census, people); return; }
  const near = (lot: number) => {
    let list = nearby.get(lot);
    if (list) return list;
    const r = city.lots[lot].rect, x = (r.x0 + r.x1) / 2, y = (r.y0 + r.y1) / 2;
    list = places.map(p => ({ lot: p.lot, d: Math.hypot(p.x - x, p.y - y) })).filter(p => p.d < REACH && p.lot !== lot)
      .sort((a, b) => a.d - b.d).slice(0, 3).map(p => p.lot);
    nearby.set(lot, list);
    return list;
  };
  for (const r of people) {
    if (r.haunt !== undefined) continue;
    const h = hash(r.id), options = near(census.households[r.household - 1].lot);
    // (Those of no fixed address keep a camp's hours instead: campLife.ts.)
    if (!outAlone(r) || r.job?.role || homeless(r) || !options.length || (h % 1000) / 1000 < HOMEBODIES) { r.haunt = null; continue; }
    const hours = HOURS.filter(at => free(r, at * 60));
    r.haunt = hours.length ? { lot: options[(h >>> 10) % options.length], at: hours[(h >>> 4) % hours.length] * 60 } : null;
  }
  setOutings(city, census, people);
}

/** Whether an hour from `at` misses their shift and the trips either side of it. */
function free(r: Resident, at: number): boolean {
  return [r.job, r.side].every((job) => {
    if (!job) return true;
    const lead = (job.travelMinutes ?? 0) + 30, from = job.start - lead, span = job.duration + 2 * lead;
    const overlaps = (a: number) => ((a - from) % 1440 + 1440) % 1440 < span;
    return !overlaps(at) && !overlaps(at + HABIT_MINUTES - 1);
  });
}

/** Where their habit has them at `minutes`, if anywhere. */
export const hauntAt = (r: Resident, minutes: number): number | undefined =>
  r.haunt && ((minutes - r.haunt.at) % 1440 + 1440) % 1440 < HABIT_MINUTES ? r.haunt.lot : undefined;
