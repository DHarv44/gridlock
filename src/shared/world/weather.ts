// Weather: a spell of one kind at a time, drifting into the next (server systems/weather.ts picks
// them, from the universe's climate, WorldSpec.climate; snapshots carry it as `wx`). The client
// draws it (render/weather.ts: rain, lightning; render/scene.ts: cloud, fog and the light).
import type { ClimateSpec } from '../packs/types';

export const WEATHER_KINDS = ['clear', 'cloudy', 'rain', 'storm', 'fog'] as const;
export type WeatherKind = typeof WEATHER_KINDS[number];

/** How much of each there is (0..1): what a spell, or the drift between two, looks like. */
export interface Sky { cloud: number; rain: number; storm: number; fog: number }

const LOOK: Record<WeatherKind, Sky> = {
  clear: { cloud: 0, rain: 0, storm: 0, fog: 0 },
  cloudy: { cloud: 0.7, rain: 0, storm: 0, fog: 0.05 },
  rain: { cloud: 0.9, rain: 0.55, storm: 0, fog: 0.15 },
  storm: { cloud: 1, rain: 1, storm: 1, fog: 0.25 },
  fog: { cloud: 0.75, rain: 0, storm: 0, fog: 1 },
};

/** The sky between spell `from` and spell `to`, `t` of the way (indexes into WEATHER_KINDS). */
export function skyOf(from: number, to: number, t: number, out: Sky): Sky {
  const a = LOOK[WEATHER_KINDS[from] ?? 'clear'], b = LOOK[WEATHER_KINDS[to] ?? 'clear'];
  const k = Math.max(0, Math.min(1, t));
  out.cloud = a.cloud + (b.cloud - a.cloud) * k;
  out.rain = a.rain + (b.rain - a.rain) * k;
  out.storm = a.storm + (b.storm - a.storm) * k;
  out.fog = a.fog + (b.fog - a.fog) * k;
  return out;
}

/** Fair weather, everywhere that doesn't say otherwise. */
export const DEFAULT_CLIMATE: ClimateSpec = { odds: { clear: 1 } };
