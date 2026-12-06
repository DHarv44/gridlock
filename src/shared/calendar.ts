// The game's calendar: months and seasons on top of the game day (shared/gameTime.ts keeps the week).
// A month is `daysPerMonth` game days (WorldSpec.calendar; the universe names the months and which
// fall in which season). The date is the room's calendar day: its game day plus a shift a new game's
// starting month or the `month` cheat sets (World.calendarShift), so jumping the season never moves
// rent, markets or the week.
// The server picks the weather by it (systems/weather.ts); the client lights the day by it (the sun
// rises later in winter: daylight.ts) and the artist's foliage follows it (client game/season.ts).
import { WORLD } from './world/worldSpec';

export const SEASONS = ['winter', 'spring', 'summer', 'autumn'] as const;
export type Season = typeof SEASONS[number];

/** A universe's calendar (WorldSpec.calendar). `months`: twelve names, January first. `seasons`:
 *  the months (1-12) of each. `start`: the month and year of game day 0. */
export interface CalendarSpec {
  daysPerMonth: number;
  months: string[];
  seasons: Record<Season, number[]>;
  start: { month: number; year: number };
}

/** Where nothing says otherwise: a week a month (a year is 84 game days, about 34 real hours at a
 *  24-minute day), northern seasons, starting in October. */
export const DEFAULT_CALENDAR: CalendarSpec = {
  daysPerMonth: 7,
  months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  seasons: { winter: [12, 1, 2], spring: [3, 4, 5], summer: [6, 7, 8], autumn: [9, 10, 11] },
  start: { month: 10, year: 2026 },
};

/** How long a month can be, picked by a new game's host (front/screens/games.ts): the first is the
 *  usual. A game keeps its own (World.daysPerMonth, saved with it); one saved before has its universe's. */
export const DAYS_PER_MONTH = [7, 14, 30];

/** A month's length as sent by a browser (a new game's); anything else: none. */
export function cleanDays(raw: unknown): number | undefined {
  const n = Math.round(Number(raw));
  return DAYS_PER_MONTH.includes(n) ? n : undefined;
}

const sized = new WeakMap<CalendarSpec, Map<number, CalendarSpec>>();
/** The universe's calendar with months `days` long (none: its own length); the same object each time. */
export function calendarFor(days?: number): CalendarSpec {
  const spec = WORLD.calendar ?? DEFAULT_CALENDAR;
  if (!days || days === spec.daysPerMonth) return spec;
  let m = sized.get(spec);
  if (!m) sized.set(spec, (m = new Map()));
  let out = m.get(days);
  if (!out) m.set(days, (out = { ...spec, daysPerMonth: days }));
  return out;
}

/** This page's game's month length (the client, from the server's welcome); a server passes each
 *  room's calendar (World.calendar) instead. */
let pageDays: number | undefined;
export const setDaysPerMonth = (days: number | undefined): void => { pageDays = days; };
export const calendarSpec = (): CalendarSpec => calendarFor(pageDays);

export interface CalendarDate {
  /** 1-12. */
  month: number;
  /** 1..daysPerMonth. */
  day: number;
  year: number;
  season: Season;
  /** How far through the year (0 the start of 1 January, smooth through each day). */
  yearT: number;
}

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** The season month `month` (1-12) is in. */
export function seasonOf(month: number, spec = calendarSpec()): Season {
  return SEASONS.find((s) => spec.seasons[s].includes(month)) ?? 'winter';
}

/** The date on calendar day `cday` (game day + World.calendarShift), `minutes` into it. */
export function dateOf(cday: number, minutes = 0, spec = calendarSpec()): CalendarDate {
  const dpm = Math.max(1, Math.floor(spec.daysPerMonth));
  const d = Math.floor(cday);
  const months = Math.floor(d / dpm) + spec.start.month - 1; // since January of the start year
  const month = mod(months, 12) + 1, day = mod(d, dpm) + 1;
  const into = Math.max(0, Math.min(1, minutes / 1440));
  return { month, day, year: spec.start.year + Math.floor(months / 12), season: seasonOf(month, spec), yearT: (month - 1 + (day - 1 + into) / dpm) / 12 };
}

/** How cold it is `yearT` through the year: 0 at midsummer to 1 at midwinter, smoothly (coldest
 *  mid-January, a few weeks after the shortest day). */
export const coldOf = (yearT: number): number => 0.5 + 0.5 * Math.cos(2 * Math.PI * (yearT - 15 / 365));

/** The calendar day with the month set to `month` (1-12), the day of the month kept: the shift to
 *  add to get there going forward (0 if it's that month already). */
export function shiftToMonth(cday: number, month: number, spec = calendarSpec()): number {
  const dpm = Math.max(1, Math.floor(spec.daysPerMonth));
  return mod(month - dateOf(cday, 0, spec).month, 12) * dpm;
}

/** "12 Jan". */
export function formatDate(d: CalendarDate, spec = calendarSpec()): string {
  return `${d.day} ${(spec.months[d.month - 1] ?? '').slice(0, 3)}`;
}

/** The real-world month (1-12) on this machine's clock: a new game starts in it, on the 1st, unless
 *  its host picks another (front/screens/games.ts; the server's own clock if the browser sent none). */
export const realMonth = (now = new Date()): number => now.getMonth() + 1;

/** A month (1-12) as sent by a browser (a new game's starting month); anything else: none. */
export function cleanMonth(raw: unknown): number | undefined {
  const m = Math.round(Number(raw));
  return m >= 1 && m <= 12 ? m : undefined;
}
