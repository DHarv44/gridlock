import { formatGameTimeRange } from './gameTime';

// In-game minutes. A shift includes its start and ends exactly at the next handoff.
export type ShopHours = 'day' | 'extended' | 'continuous';
export const SHOP_SHIFTS: Record<ShopHours, readonly number[]> = {
  day: [9 * 60],
  extended: [8 * 60, 16 * 60],
  continuous: [6 * 60, 14 * 60, 22 * 60],
};
export const SHIFT_LENGTH = 8 * 60;
function counterHoursLabel(starts: readonly number[]): string {
  return formatGameTimeRange(starts[0], starts[starts.length - 1] + SHIFT_LENGTH);
}
export const HOURS_LABEL: Record<ShopHours, string> = {
  day: counterHoursLabel(SHOP_SHIFTS.day),
  extended: counterHoursLabel(SHOP_SHIFTS.extended),
  continuous: '24 hours',
};

export function workingShift(start: number, minute: number): boolean {
  return (minute - start + 1440) % 1440 < SHIFT_LENGTH;
}

export function counterClosed(hours: ShopHours | undefined, minute: number): string | undefined {
  if (hours && !SHOP_SHIFTS[hours].some(start => workingShift(start, minute))) return 'Counter closed · ' + HOURS_LABEL[hours];
}
