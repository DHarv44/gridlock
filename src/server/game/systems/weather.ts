// The weather: spells of one kind (shared/world/weather.ts) a few game hours long, each drifting
// into the next over a minute, picked at random by the universe's climate (WorldSpec.climate). Fog
// comes mostly around dawn; snow only in a month or season whose odds list it (ClimateSpec.months,
// seasons). How long
// a spell lasts is the climate's (`spells`, by the kind as it falls: a blizzard blows long enough to
// bury the roads), and some kinds ease off into another (`tapers`: a blizzard into snow, snow into
// cloud) rather than snapping to clear. Everyone in the room sees the same sky (snapshots carry `wx`).
import { dateOf } from '../../../shared/calendar';
import { RULES } from '../../../shared/packs';
import type { ClimateSpec } from '../../../shared/packs/types';
import { WEATHER_KINDS, DEFAULT_CLIMATE, fallsAs, freezes, type WeatherKind } from '../../../shared/world/weather';
import { WORLD } from '../../../shared/world/worldSpec';
import { loose } from '../determinism';
import type { World } from '../world';

/** A spell lasts this long (game hours), give or take, unless the climate says; the change into it
 *  takes DRIFT (real seconds). */
const SPELL_H: [number, number] = [4, 10];
const DRIFT = 60;

export interface WeatherState { from: number; to: number; t: number; until: number }

const climate = (): ClimateSpec => WORLD.climate ?? DEFAULT_CLIMATE;

/** The climate's odds this time of year: its month's, else its season's, if it gives them
 *  (shared/calendar.ts). */
export function climateOdds(w: World): ClimateSpec['odds'] {
  const c = climate(), date = dateOf(w.calendarDay, 0, w.calendar);
  return c.months?.[date.month] ?? c.seasons?.[date.season] ?? c.odds;
}

/** The kind spell `i` really comes down as today (a winter storm is a blizzard). */
const falls = (w: World, i: number): WeatherKind => fallsAs(i, freezes(dateOf(w.calendarDay, 0, w.calendar).season));

const pick = (w: World, not: number): number => {
  const odds = climateOdds(w);
  const hour = w.gameMinutes / 60;
  const dawn = hour >= 4 && hour < 9;
  const weigh = (k: WeatherKind, i: number) => i === not ? 0 : (odds[k] ?? 0) * (k === 'fog' ? (dawn ? 3 : 0.25) : 1);
  const total = WEATHER_KINDS.reduce((s, k, i) => s + weigh(k, i), 0);
  if (total <= 0) return not;
  let r = loose(w) * total;
  for (let i = 0; i < WEATHER_KINDS.length; i++) if ((r -= weigh(WEATHER_KINDS[i], i)) < 0) return i;
  return not;
};

/** When a spell of `i` starting now ends (`share` of its kind's length: a tapering one is half). */
const spell = (w: World, i: number, share = 1): number => {
  const [lo, hi] = climate().spells?.[falls(w, i)] ?? SPELL_H;
  return w.time + (share * (lo + loose(w) * (hi - lo)) * 60) / RULES.gameMinutesPerSecond;
};

/** Each tick: on with this spell, or on to the next (what it tapers into, or a fresh pick). */
export function tickWeather(w: World, dt: number): void {
  const s = w.weather;
  if (s.t < 1) s.t = Math.min(1, s.t + dt / DRIFT);
  if (w.time < s.until) return;
  const into = climate().tapers?.[falls(w, s.to)];
  const next = into ? WEATHER_KINDS.indexOf(into) : pick(w, s.to);
  s.from = s.to; s.to = next; s.t = next === s.from ? 1 : 0;
  s.until = spell(w, next, into ? 0.5 : 1);
}

/** Starts a spell picked from this time of year's odds at once (a game started in another month:
 *  systems/startingMonth.ts). */
export function startSpell(w: World): void {
  const i = pick(w, -1);
  w.weather = { from: i, to: i, t: 1, until: spell(w, i) };
}

/** Sets the weather at once (the `weather` cheat); false: no such kind. */
export function setWeather(w: World, kind: string): boolean {
  const i = WEATHER_KINDS.indexOf(kind as WeatherKind);
  if (i < 0) return false;
  w.weather = { from: i, to: i, t: 1, until: spell(w, i) };
  return true;
}

/** For a snapshot: [from, to, how far between]. */
export const weatherWire = (w: World): [number, number, number] => [w.weather.from, w.weather.to, Math.round(w.weather.t * 100) / 100];
