// Headless check of the weather through the year (server systems/weather.ts, Bayhaven's climate):
// its odds go by the month (ClimateSpec.months, its seasons where a month isn't given). No rain in
// January or February, no snow from April to October, more snow than rain in December, rain and
// snow both in November and March. A blizzard blows 6 to 12 game hours and a snow 3 to 8, others
// keep their 4 to 10, and a blizzard eases off into snow and then cloud rather than clearing at once.
// `npx tsx scripts/weather-months.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-weather-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { calendarSpec, dateOf, shiftToMonth } = await import('../src/shared/calendar');
const { WEATHER_KINDS } = await import('../src/shared/world/weather');
const { setWeather, tickWeather } = await import('../src/server/game/systems/weather');
const { deterministic } = await import('../src/server/game/determinism');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
deterministic();
const room = new Room('WEATHER', RULES.citySeed);
room.stop();
const w = room.world;
const toMonth = (m: number) => { w.calendarShift += shiftToMonth(w.calendarDay, m, calendarSpec()); };
const hours = (until: number) => (until - w.time) * RULES.gameMinutesPerSecond / 60;

// 1. How long spells last, and a blizzard easing off.
toMonth(1);
const span = (kind: string) => {
  let lo = Infinity, hi = 0;
  for (let n = 0; n < 300; n++) { setWeather(w, kind); const h = hours(w.weather.until); lo = Math.min(lo, h); hi = Math.max(hi, h); }
  return [lo, hi];
};
const [bl, bh] = span('blizzard'), [nl, nh] = span('snow'), [rl, rh] = span('rain'), [cl, ch] = span('cloudy');
console.log(`     spells, game hours: blizzard ${bl.toFixed(1)}-${bh.toFixed(1)}, snow ${nl.toFixed(1)}-${nh.toFixed(1)}, rain ${rl.toFixed(1)}-${rh.toFixed(1)}, cloudy ${cl.toFixed(1)}-${ch.toFixed(1)}`);
check(bl >= 6 && bh <= 12 && bh - bl > 4, 'a blizzard blows 6 to 12 hours');
check(nl >= 3 && nh <= 8, 'a snow falls 3 to 8 hours');
check(rl >= 4 && rh <= 10 && cl >= 4 && ch <= 10, 'other weather keeps its 4 to 10 hours');
setWeather(w, 'blizzard');
const after: string[] = [];
for (let n = 0; n < 3; n++) { w.weather.until = w.time; tickWeather(w, 0.01); after.push(WEATHER_KINDS[w.weather.to]); }
console.log(`     after a blizzard: ${after.join(' → ')}`);
check(after[0] === 'snow' && after[1] === 'cloudy', 'a blizzard eases off into snow, then cloud');

// 2. A year of weather: hours of each kind, month by month (400 spells a month).
const MONTHS = calendarSpec().months.map((m) => m.slice(0, 3));
const year: Record<string, number>[] = [];
for (let m = 1; m <= 12; m++) {
  toMonth(m);
  if (dateOf(w.calendarDay).month !== m) throw new Error(`not in month ${m}`);
  const got: Record<string, number> = Object.fromEntries(WEATHER_KINDS.map((k) => [k, 0]));
  setWeather(w, 'clear');
  for (let n = 0; n < 400; n++) {
    w.weather.until = w.time;
    tickWeather(w, 0.01);
    got[WEATHER_KINDS[w.weather.to]] += hours(w.weather.until);
  }
  year.push(got);
}
const wet = (g: Record<string, number>) => g.rain + g.storm, white = (g: Record<string, number>) => g.snow + g.blizzard;
console.log('     hours in 400 spells:  ' + MONTHS.map((m) => m.padStart(5)).join(''));
for (const [name, of] of [['rain/storm', wet], ['snow', (g: Record<string, number>) => g.snow], ['blizzard', (g: Record<string, number>) => g.blizzard]] as const)
  console.log(`     ${name.padEnd(20)}` + year.map((g) => String(Math.round(of(g))).padStart(5)).join(''));
const [jan, feb, mar, apr, , , , , , oct, nov, dec] = year;
check(wet(jan) === 0 && wet(feb) === 0 && white(jan) > 0 && white(feb) > 0, 'no rain in January or February, only snow');
check(year.slice(3, 10).every((g) => white(g) === 0), 'no snow from April to October');
check(wet(apr) > 0 && wet(oct) > 0, 'rain in April and October');
check(white(dec) > wet(dec) && wet(dec) > 0 && dec.blizzard > 0, 'December: more snow than rain, and the odd blizzard');
check(wet(nov) > 0 && white(nov) > 0 && nov.blizzard === 0, 'November: rain and the first light snow');
check(wet(mar) > 0 && white(mar) > 0, 'March: snow and rain');
check(jan.blizzard + feb.blizzard > dec.blizzard, 'blizzards likeliest in January and February');

console.log(failures ? `${failures} weather check(s) FAILED` : 'all weather checks passed');
process.exit(failures ? 1 : 0);
