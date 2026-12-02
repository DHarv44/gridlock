// What the territory sounds like on foot (client audio/ambience.ts): no engines anywhere, so it's
// wind over open ground, crickets after dark, and people in town. Recordings: ASSETS.md `amb_*`.
import type { AmbienceSpec, ZoneAmbience } from '../../shared/packs/types';

export const AMB: Record<string, ZoneAmbience> = {
  town: { day: { amb_wind: 0.3 }, night: { amb_wind: 0.2, amb_night: 0.5 } },
  homesteads: { day: { amb_wind: 0.45 }, night: { amb_night: 0.9 } },
  prairie: { day: { amb_wind: 0.8 }, night: { amb_wind: 0.4, amb_night: 0.8 } },
  badlands: { day: { amb_wind: 1 }, night: { amb_wind: 0.8, amb_night: 0.3 } },
  fort: { day: { amb_wind: 0.6 }, night: { amb_wind: 0.4, amb_night: 0.6 } },
};

export const AMBIENCE: AmbienceSpec = {
  water: { sound: 'amb_shore', gain: 0.45 },
  crowd: { sound: 'amb_crowd', gain: 0.5 },
  high: { sound: 'amb_wind', gain: 0.5 },
};
