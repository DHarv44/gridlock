/** Format simulation minutes as a time of day, including shift ends past midnight. */
export function formatGameTime(minutes: number): string {
  const minuteOfDay = ((Math.floor(minutes) % 1440) + 1440) % 1440;
  const hour = Math.floor(minuteOfDay / 60);
  const minute = String(minuteOfDay % 60).padStart(2, '0');
  return `${hour % 12 || 12}:${minute} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function formatGameTimeRange(start: number, end: number): string {
  return `${formatGameTime(start)}–${formatGameTime(end)}`;
}
