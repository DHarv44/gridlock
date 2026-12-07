// Headless check of the calendar (shared/calendar.ts): months roll over every `daysPerMonth` game
// days and the year with them; the seasons follow the months; daylight follows the month
// (shared/daylight.ts); the weather's odds follow the season (snow only in winter, hardly ever in
// Redrock); the cheats (time hh / hh:mm / hhmm, month, weather snow and fog); and the calendar's
// shift is saved with the room.
// `npx tsx scripts/calendar.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-calendar-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { actualMonthLabel, calendarDayOf, calendarFor, calendarSpec, cleanDays, dateOf, formatDate, monthLengthLabel, nextMonthLength, seasonOf } = await import('../src/shared/calendar');
const { daylight, sunHour } = await import('../src/shared/daylight');
const { formatGameDayTime, formatHudDateTime } = await import('../src/shared/gameTime');
const { WEATHER_KINDS, freezes, skyOf } = await import('../src/shared/world/weather');
const { climateOdds, tickWeather } = await import('../src/server/game/systems/weather');
const { cheat } = await import('../src/server/game/systems/cheats');
const { WORLD } = await import('../src/shared/world/worldSpec');
const { UNIVERSE } = await import('../src/shared/packs');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

// The calendar itself.
const spec = calendarSpec(), year = spec.start.year + 1;
const d0 = dateOf(0), toJan = calendarDayOf(year, 1, 1, spec);
check(d0.day === 1 && d0.month === spec.start.month && d0.year === spec.start.year, `game day 0 is ${formatDate(d0)} ${d0.year}`);
const jan = dateOf(toJan), dec = dateOf(toJan - 1);
check(dec.month === 12 && jan.month === 1 && jan.year === dec.year + 1, 'December rolls into the next year');
check([12, 1, 2].every(m => seasonOf(m) === 'winter') && seasonOf(4) === 'spring' && seasonOf(7) === 'summer' && seasonOf(10) === 'autumn', 'seasons follow months');
const yearDays = calendarDayOf(year + 1, 1, 1, spec) - toJan;
check(jan.yearT === 0 && dateOf(toJan, 720).yearT === 0.5 / yearDays && dateOf(toJan + yearDays - 1, 1439).yearT > 0.99, 'daylight advances through the full year');
check(formatGameDayTime(0, 19 * 60, toJan) === 'Mon 1 Jan, 7:00 PM', 'phone clock keeps the game weekday');
check(formatHudDateTime(0, toJan) === `Jan 1, ${year} · 12:00 AM` && formatHudDateTime(12 * 60, toJan) === `Jan 1, ${year} · 12:00 PM`, 'HUD shows the room date, year and 12-hour game time');
const real = calendarFor(0);
check(Array.from({ length: 32 }, (_, n) => n).every(n => cleanDays(n) === n && nextMonthLength(n, 1) === (n + 1) % 32 && nextMonthLength(n, -1) === (n + 31) % 32),
  'the selector offers Actual calendar and every fixed length from 1 through 31 in either direction');
check([-1, 32, 2.5, '14', null, NaN].every(n => cleanDays(n) === undefined), 'only supported integer choices are accepted');
check(monthLengthLabel(0) === 'Actual calendar' && monthLengthLabel(1) === '1 day' && monthLengthLabel(31) === '31 days', 'the calendar option and fixed lengths have distinct labels');
for (const [y, m, days] of [[2024, 2, 29], [2027, 2, 28], [2028, 2, 29], [2100, 2, 28], [2027, 4, 30], [2027, 12, 31]]) {
  const first = calendarDayOf(y, m, 1, real), end = dateOf(first + days - 1, 0, real), next = dateOf(first + days, 0, real);
  check(actualMonthLabel(end) === `${real.months[m - 1]} ${y} · ${days} days`, `the Actual calendar control shows the day count for ${m}/${y}`);
  check(end.day === days && end.month === m && end.year === y && next.day === 1 && next.month === m % 12 + 1, `Gregorian month length for ${m}/${y}`);
}

// Daylight by the month, at the universe's latitude.
const lat = UNIVERSE.sky.latitude, at = (m: number) => daylight((m - 0.5) / 12, lat);
const w1 = at(1), s7 = at(7), e3 = daylight(79 / 365, lat);
const hm = (h: number) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
check(w1.rise > 7 && w1.set < 17 && s7.rise < 5 && s7.set > 19, `January ${hm(w1.rise)}-${hm(w1.set)}, July ${hm(s7.rise)}-${hm(s7.set)} (latitude ${lat})`);
check(Math.abs(e3.rise - 6) < 0.15 && Math.abs(e3.set - 18) < 0.15, `the equinox ${hm(e3.rise)}-${hm(e3.set)}`);
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9 || Math.abs(Math.abs(a - b) - 24) < 1e-9;
check(near(sunHour(w1.rise, w1.rise, w1.set), 6) && near(sunHour(w1.set, w1.rise, w1.set), 18) && near(sunHour(12, w1.rise, w1.set), 12) && near(sunHour(0, w1.rise, w1.set), 0), 'sunrise is the sun\'s 6, sunset its 18, noon 12, midnight 0');

// A room: the date goes on as the days pass, and the cheats.
const room = new Room('CALENDAR', RULES.citySeed);
room.stop();
const joined = room.join('Keeper', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined, w = room.world;
w.gameMinutes = 1440 - 0.5;
const day = w.gameDay;
for (let k = 0; k < 30; k++) room.tick();
check(w.gameDay === day + 1 && w.calendarDay === w.gameDay, `midnight: game day ${day} -> ${w.gameDay}`);
const run = (line: string) => cheat(w, pl, line);
run('time 1930'); const a = w.gameMinutes;
run('time 7'); const b = w.gameMinutes;
run('time 22:15'); const c = w.gameMinutes;
check(a === 1170 && b === 420 && c === 1335, `time 1930, 7, 22:15 -> ${a}, ${b}, ${c} minutes`);
check(run('time 2460').startsWith('Usage') && run('time 25').startsWith('Usage') && w.gameMinutes === 1335, 'time 2460 and 25 are refused');
const before = dateOf(w.calendarDay), gd = w.gameDay, mins = w.gameMinutes;
const said = run('month 1');
const now = dateOf(w.calendarDay);
check(now.month === 1 && now.day === before.day && now.season === 'winter' && w.gameDay === gd && w.gameMinutes === mins, `month 1: ${said} (day ${before.day} kept, game day and clock untouched)`);
run('month jul');
check(dateOf(w.calendarDay).month === 7 && dateOf(w.calendarDay).season === 'summer', `month jul: ${formatDate(dateOf(w.calendarDay))}`);
check(run('month 13').startsWith('Usage') && run('month').startsWith('Usage'), 'month 13 and no month are refused');
check(run('weather snow').includes('snow') && WEATHER_KINDS[w.weather.to] === 'snow' && w.weather.t === 1, 'weather snow');
check(run('weather fog').includes('fog') && WEATHER_KINDS[w.weather.to] === 'fog', 'weather fog');
const sky = skyOf(WEATHER_KINDS.indexOf('fog'), WEATHER_KINDS.indexOf('fog'), 1, { cloud: 0, rain: 0, storm: 0, fog: 0, snow: 0 });
check(sky.fog === 1 && sky.snow === 0, 'a fog spell is fog through and through');
check(run('weather sleet').startsWith('Usage') && run('weather sleet').includes('snow'), 'an unknown weather lists snow among the kinds');

// The weather's odds through the year: snow in winter, never in summer.
const spells = (month: number) => {
  run(`month ${month}`);
  const n: Record<string, number> = {};
  for (let i = 0; i < 3000; i++) { w.weather.until = w.time; tickWeather(w, 0); n[WEATHER_KINDS[w.weather.to]] = (n[WEATHER_KINDS[w.weather.to]] ?? 0) + 1; }
  return n;
};
const july = spells(7), january = spells(1);
check(!july.snow && !!climateOdds(w).snow, `July brings no snow (${JSON.stringify(july)})`);
// (As often as the pack's January odds have it, its month's or else its winter's: Bayhaven's a
// quarter of the spells, Redrock's a rare one.)
const winterShare = (() => { const o = WORLD.climate?.months?.[1] ?? WORLD.climate?.seasons?.winter ?? {}; return (o.snow ?? 0) / (Object.values(o).reduce<number>((s, v) => s + (v ?? 0), 0) || 1); })();
check((january.snow ?? 0) > 0 && (january.snow ?? 0) < 3000 * winterShare * 4, `January does, as its odds say (${january.snow} of 3000 spells; ${(winterShare * 100).toFixed(1)}% of the odds)`);
const redrock = (await import('../src/universes/redrock')).REDROCK.world!.climate!;
const share = (o: Partial<Record<string, number>>) => (o.snow ?? 0) / Object.values(o).reduce<number>((s, v) => s + (v ?? 0), 0);
check(share(redrock.seasons?.winter ?? redrock.odds) < 0.01 && !Object.entries(redrock.seasons ?? {}).some(([s, o]) => s !== 'winter' && o?.snow) && !redrock.odds.snow && !redrock.freezes?.length,
  `Redrock: snow on ${(share(redrock.seasons?.winter ?? {}) * 100).toFixed(1)}% of winter spells, never otherwise, and its storms stay thunderstorms`);

// Freezing: rain falls as snow, a storm's a blizzard (snow and wind, no rain); a blizzard on its own.
const blank = () => ({ cloud: 0, rain: 0, storm: 0, fog: 0, snow: 0 });
const K = (k: string) => WEATHER_KINDS.indexOf(k as never);
const cold = { rain: skyOf(K('rain'), K('rain'), 1, blank(), true), storm: skyOf(K('storm'), K('storm'), 1, blank(), true), snow: skyOf(K('snow'), K('snow'), 1, blank()) };
check(cold.rain.rain === 0 && cold.rain.snow === cold.snow.snow && cold.snow.snow > 0.4 && cold.snow.snow < 0.7, `freezing, rain falls as snow (${cold.rain.snow}); a snow spell is ${cold.snow.snow}`);
check(cold.storm.rain === 0 && cold.storm.snow === 1 && cold.storm.storm === 1, 'freezing, a storm is a blizzard: all snow, a storm\'s wind, no rain');
check(skyOf(K('rain'), K('rain'), 1, blank()).rain > 0, 'not freezing, rain is rain');
check(run('weather blizzard').includes('blizzard') && WEATHER_KINDS[w.weather.to] === 'blizzard' && skyOf(w.weather.from, w.weather.to, 1, blank()).snow === 1, 'weather blizzard, in any month');
check(freezes('winter') === !!WORLD.climate?.freezes?.includes('winter') && !freezes('summer'), `${UNIVERSE.name} freezes in: ${WORLD.climate?.freezes?.join(', ') || 'never'}`);
check(!!WORLD.calendar && WORLD.calendar.months.length === 12, `${UNIVERSE.name} names its months`);

// Saved with the room.
const shift = w.calendarShift;
const saved = (room as unknown as { capture(): { calendarShift?: number } }).capture();
check(shift > 0 && saved.calendarShift === shift, `the calendar's shift is saved (${saved.calendarShift} days)`);

console.log(failures ? `${failures} check(s) failed` : 'all calendar checks passed');
process.exit(failures ? 1 : 0);
