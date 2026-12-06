// The weather: spells of one kind (shared/world/weather.ts) a few minutes long, each drifting into
// the next over a minute, picked at random by the universe's climate (WorldSpec.climate). Fog comes
// mostly around dawn; snow only in a season whose odds list it (ClimateSpec.seasons). Everyone in
// the room sees the same sky (snapshots carry `wx`).
import { dateOf } from '../../../shared/calendar';
import type { ClimateSpec } from '../../../shared/packs/types';
import { WEATHER_KINDS, DEFAULT_CLIMATE, type WeatherKind } from '../../../shared/world/weather';
import { WORLD } from '../../../shared/world/worldSpec';
import { loose } from '../determinism';
import type { World } from '../world';

/** A spell lasts this long (real seconds), give or take; the change into it takes DRIFT. */
const SPELL = [240, 600] as const;
const DRIFT = 60;

export interface WeatherState { from: number; to: number; t: number; until: number }

/** The climate's odds this time of year: its season's, if it gives them (shared/calendar.ts). */
export function climateOdds(w: World): ClimateSpec['odds'] {
  const climate = WORLD.climate ?? DEFAULT_CLIMATE;
  return climate.seasons?.[dateOf(w.calendarDay).season] ?? climate.odds;
}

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

const spell = (w: World) => w.time + SPELL[0] + loose(w) * (SPELL[1] - SPELL[0]);

/** Each tick: on with this spell, or on to the next. */
export function tickWeather(w: World, dt: number): void {
  const s = w.weather;
  if (s.t < 1) s.t = Math.min(1, s.t + dt / DRIFT);
  if (w.time < s.until) return;
  const next = pick(w, s.to);
  s.from = s.to; s.to = next; s.t = next === s.from ? 1 : 0;
  s.until = spell(w);
}

/** Sets the weather at once (the `weather` cheat); false: no such kind. */
export function setWeather(w: World, kind: string): boolean {
  const i = WEATHER_KINDS.indexOf(kind as WeatherKind);
  if (i < 0) return false;
  w.weather = { from: i, to: i, t: 1, until: spell(w) };
  return true;
}

/** For a snapshot: [from, to, how far between]. */
export const weatherWire = (w: World): [number, number, number] => [w.weather.from, w.weather.to, Math.round(w.weather.t * 100) / 100];
