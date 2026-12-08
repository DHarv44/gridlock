// Calendar metadata is independent of city layout and save-version compatibility.
import { calendarFor, cleanDays, dateOf } from '../shared/calendar';
import type { RoomSave } from './persist';

export interface SavedCalendar {
  gameDay: number;
  calendarShift: number;
  gameMinutes: number;
  daysPerMonth: number;
}

/** Missing legacy fields had defined defaults: day/shift zero and seven-day months. Explicitly
 *  invalid values are NOT a new-game request. They must fall back to a good backup or fail closed. */
export function savedCalendar(save: Partial<RoomSave>): SavedCalendar | null {
  if (save.settings !== undefined && (!save.settings || typeof save.settings !== 'object' || Array.isArray(save.settings))) return null;
  const gameDay = save.gameDay === undefined ? 0 : save.gameDay;
  const calendarShift = save.calendarShift === undefined ? 0 : save.calendarShift;
  const rawDays = save.settings?.daysPerMonth !== undefined ? save.settings.daysPerMonth : save.daysPerMonth;
  const daysPerMonth = rawDays === undefined ? 7 : cleanDays(rawDays);
  const gameMinutes = save.gameMinutes;
  if (!Number.isSafeInteger(gameDay) || gameDay < 0 || !Number.isSafeInteger(calendarShift)
    || !Number.isSafeInteger(gameDay + calendarShift) || daysPerMonth === undefined
    || typeof gameMinutes !== 'number' || !Number.isFinite(gameMinutes) || gameMinutes < 0 || gameMinutes >= 1440) return null;
  const date = dateOf(gameDay + calendarShift, gameMinutes, calendarFor(daysPerMonth));
  if (!Number.isFinite(date.year) || !Number.isFinite(date.day) || date.month < 1 || date.month > 12) return null;
  return { gameDay, calendarShift, gameMinutes, daysPerMonth };
}
