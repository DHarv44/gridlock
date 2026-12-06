// Weather: a spell of one kind at a time, drifting into the next (server systems/weather.ts picks
// them, from the universe's climate, WorldSpec.climate; snapshots carry it as `wx`). The client
// draws it (render/weather.ts: rain, lightning; render/scene.ts: cloud, fog and the light).
import type { ClimateSpec } from '../packs/types';
import { WORLD } from './worldSpec';

// (Snapshots send a kind's index: new kinds go on the end.)
export const WEATHER_KINDS = ['clear', 'cloudy', 'rain', 'storm', 'fog', 'snow', 'blizzard'] as const;
export type WeatherKind = typeof WEATHER_KINDS[number];

/** How much of each there is (0..1): what a spell, or the drift between two, looks like. `snow`
 *  falling (the climate only brings it in a cold month or season: ClimateSpec.months, seasons): a snow spell's
 *  about half, a blizzard's all of it, with a storm's wind (and no lightning). */
export interface Sky { cloud: number; rain: number; storm: number; fog: number; snow: number }

const LOOK: Record<WeatherKind, Sky> = {
  clear: { cloud: 0, rain: 0, storm: 0, fog: 0, snow: 0 },
  cloudy: { cloud: 0.7, rain: 0, storm: 0, fog: 0.05, snow: 0 },
  rain: { cloud: 0.9, rain: 0.55, storm: 0, fog: 0.15, snow: 0 },
  storm: { cloud: 1, rain: 1, storm: 1, fog: 0.25, snow: 0 },
  fog: { cloud: 0.75, rain: 0, storm: 0, fog: 1, snow: 0 },
  snow: { cloud: 0.85, rain: 0, storm: 0, fog: 0.3, snow: 0.55 },
  blizzard: { cloud: 1, rain: 0, storm: 1, fog: 0.5, snow: 1 },
};

/** In a freezing season (ClimateSpec.freezes) rain falls as snow and a storm's a blizzard. */
const FROZEN: Partial<Record<WeatherKind, WeatherKind>> = { rain: 'snow', storm: 'blizzard' };

/** Does it freeze in `season` (ClimateSpec.freezes)? Then rain comes down as snow. */
export const freezes = (season: import('../calendar').Season): boolean => !!WORLD.climate?.freezes?.includes(season);

/** The kind a spell (an index into WEATHER_KINDS) really comes down as: in a freezing season, rain
 *  as snow and a storm as a blizzard. */
export function fallsAs(i: number, freezing: boolean): WeatherKind {
  const k = WEATHER_KINDS[i] ?? 'clear';
  return freezing ? FROZEN[k] ?? k : k;
}

/** The sky between spell `from` and spell `to`, `t` of the way (indexes into WEATHER_KINDS);
 *  `freezing`, rain as snow and a storm as a blizzard (freezes). */
export function skyOf(from: number, to: number, t: number, out: Sky, freezing = false): Sky {
  const a = LOOK[fallsAs(from, freezing)], b = LOOK[fallsAs(to, freezing)];
  const k = Math.max(0, Math.min(1, t));
  out.cloud = a.cloud + (b.cloud - a.cloud) * k;
  out.rain = a.rain + (b.rain - a.rain) * k;
  out.storm = a.storm + (b.storm - a.storm) * k;
  out.fog = a.fog + (b.fog - a.fog) * k;
  out.snow = a.snow + (b.snow - a.snow) * k;
  return out;
}

/** Fair weather, everywhere that doesn't say otherwise. */
export const DEFAULT_CLIMATE: ClimateSpec = { odds: { clear: 1 } };

/** The universe's climate (WorldSpec.climate), or fair weather. */
export const climateOf = (): ClimateSpec => WORLD.climate ?? DEFAULT_CLIMATE;

/** The climate's odds in `month` (1-12), of `season`: its month's, else its season's, else its own. */
export function oddsIn(month: number, season: import('../calendar').Season): ClimateSpec['odds'] {
  const c = climateOf();
  return c.months?.[month] ?? c.seasons?.[season] ?? c.odds;
}

/** A winter month that snow comes in: a game started in it begins under a light cover (server
 *  systems/startingMonth.ts), and so does the front end's city then (front/backdrop.ts). */
export function snowLiesIn(month: number, season: import('../calendar').Season): boolean {
  const odds = oddsIn(month, season);
  return season === 'winter' && ((odds.snow ?? 0) > 0 || (odds.blizzard ?? 0) > 0);
}

/** That cover: inches on the streets, and three times that off them (server systems/roadSnow.ts setSnow). */
export const START_COVER_IN = 2;
