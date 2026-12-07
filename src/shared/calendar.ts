// The game's calendar: months and seasons on top of the game day (shared/gameTime.ts keeps the week).
// A month has its actual calendar length or a fixed number of game days (WorldSpec.calendar; the universe names the months and which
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
  /** Zero uses Gregorian month lengths, including leap years. */
  daysPerMonth: number;
  months: string[];
  seasons: Record<Season, number[]>;
  start: { month: number; year: number };
}

/** Gregorian months and northern seasons, starting in October. */
export const DEFAULT_CALENDAR: CalendarSpec = {
  daysPerMonth: 0,
  months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  seasons: { winter: [12, 1, 2], spring: [3, 4, 5], summer: [6, 7, 8], autumn: [9, 10, 11] },
  start: { month: 10, year: 2026 },
};

export const REAL_MONTHS = 0;
/** Choice 0 follows the calendar. Choices 1 through 31 are fixed lengths. */
export const DAYS_PER_MONTH: readonly number[] = Array.from({ length: 32 }, (_, days) => days);

export function cleanDays(raw: unknown): number | undefined {
  return DAYS_PER_MONTH.find(days => days === raw);
}

export function nextMonthLength(days: number, direction: -1 | 1): number {
  return (days + direction + DAYS_PER_MONTH.length) % DAYS_PER_MONTH.length;
}

export const monthLengthLabel = (days: number): string => days === REAL_MONTHS ? 'Actual calendar' : days === 1 ? '1 day' : days + ' days';

const sized = new WeakMap<CalendarSpec, Map<number, CalendarSpec>>();
/** The universe's calendar with months `days` long (none: its own length); the same object each time. */
export function calendarFor(days?: number): CalendarSpec {
  const spec = WORLD.calendar ?? DEFAULT_CALENDAR;
  if (days === undefined || days === spec.daysPerMonth) return spec;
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
  /** One-based day of the month. */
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

const DAY_MS = 86400000;

function daysInMonth(year: number, month: number, spec: CalendarSpec): number {
  return spec.daysPerMonth || new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** The Actual calendar option previews the Gregorian length even in a fixed-length room. */
export function actualMonthLabel({ year, month }: Pick<CalendarDate, 'year' | 'month'>): string {
  const spec = calendarFor(REAL_MONTHS);
  return `${spec.months[month - 1]} ${year} · ${daysInMonth(year, month, spec)} days`;
}

/** Convert a displayed date to the room's calendar day, clamping to the last day of shorter months. */
export function calendarDayOf(year: number, month: number, day: number, spec: CalendarSpec): number {
  const n = Math.min(day, daysInMonth(year, month, spec));
  if (spec.daysPerMonth) return ((year - spec.start.year) * 12 + month - spec.start.month) * spec.daysPerMonth + n - 1;
  return (Date.UTC(year, month - 1, n) - Date.UTC(spec.start.year, spec.start.month - 1, 1)) / DAY_MS;
}

// Lighting and weather read the date repeatedly through the day. Decode each calendar day once.
const lastDay = new WeakMap<CalendarSpec, { offset: number; year: number; month: number; day: number; yearDay: number; yearLength: number; season: Season }>();

/** The date on calendar day `cday` (game day + World.calendarShift), `minutes` into it. */
export function dateOf(cday: number, minutes = 0, spec = calendarSpec()): CalendarDate {
  const offset = Math.floor(cday);
  let cached = lastDay.get(spec);
  if (!cached || cached.offset !== offset) {
    let year: number, month: number, day: number, yearDay: number, yearLength: number;
    const dpm = spec.daysPerMonth;
    if (dpm) {
      const months = Math.floor(offset / dpm) + spec.start.month - 1;
      year = spec.start.year + Math.floor(months / 12);
      month = mod(months, 12) + 1;
      day = mod(offset, dpm) + 1;
      yearDay = (month - 1) * dpm + day - 1;
      yearLength = 12 * dpm;
    } else {
      const stamp = Date.UTC(spec.start.year, spec.start.month - 1, 1) + offset * DAY_MS;
      const date = new Date(stamp);
      year = date.getUTCFullYear(); month = date.getUTCMonth() + 1; day = date.getUTCDate();
      const jan = Date.UTC(year, 0, 1);
      yearDay = (stamp - jan) / DAY_MS;
      yearLength = (Date.UTC(year + 1, 0, 1) - jan) / DAY_MS;
    }
    cached = { offset, year, month, day, yearDay, yearLength, season: seasonOf(month, spec) };
    lastDay.set(spec, cached);
  }
  const { year, month, day, season, yearDay, yearLength } = cached;
  return { year, month, day, season, yearT: (yearDay + Math.max(0, Math.min(1, minutes / 1440))) / yearLength };
}

/** How cold it is `yearT` through the year: 0 at midsummer to 1 at midwinter, smoothly (coldest
 *  mid-January, a few weeks after the shortest day). */
export const coldOf = (yearT: number): number => 0.5 + 0.5 * Math.cos(2 * Math.PI * (yearT - 15 / 365));

/** The calendar day with the month set to `month` (1-12), the day of the month kept: the shift to
 *  add to get there going forward (0 if it's that month already). */
export function shiftToMonth(cday: number, month: number, spec = calendarSpec()): number {
  const current = dateOf(cday, 0, spec);
  const year = current.year + (month < current.month ? 1 : 0);
  return calendarDayOf(year, month, current.day, spec) - Math.floor(cday);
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
