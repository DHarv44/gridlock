import { calendarSpec, dateOf, formatDate } from './calendar';

/** Format simulation minutes as a time of day, including shift ends past midnight. */
export function formatGameTime(minutes: number): string {
  const minuteOfDay = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  const hour = Math.floor(minuteOfDay / 60);
  const minute = String(minuteOfDay % 60).padStart(2, '0');
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** The game's week (game day 0 is a Monday): market days (world/market.ts), the phone's clock. */
export const WEEK = 7;
export const DAY_NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
/** Game day `day`'s place in the week (0 Monday). */
export const weekday = (day: number) => ((day % WEEK) + WEEK) % WEEK;
/** "Wed 9:30 AM"; with the calendar day (shared/calendar.ts), "Wed 12 Jan, 9:30 AM". */
export const formatGameDayTime = (day: number, minutes: number, cday?: number) =>
  `${DAY_NAMES[weekday(day)].slice(0, 3)} ${cday === undefined ? '' : `${formatDate(dateOf(cday))}, `}${formatGameTime(minutes)}`;
/** The HUD's clock: the month, never the day of it: "June, Wed 9:30 AM" ("Wed 9:30 AM" without the calendar day). */
export const formatGameMonthTime = (day: number, minutes: number, cday?: number) =>
  `${cday === undefined ? '' : `${calendarSpec().months[dateOf(cday).month - 1] ?? ''}, `}${DAY_NAMES[weekday(day)].slice(0, 3)} ${formatGameTime(minutes)}`;

export function formatGameTimeRange(start: number, end: number): string {
  return `${formatGameTime(start)}–${formatGameTime(end)}`;
}
