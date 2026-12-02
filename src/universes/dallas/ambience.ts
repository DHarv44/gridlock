// What 1930 Dallas sounds like on foot (client audio/ambience.ts): a thinner traffic hum than a
// modern city, crickets along the river. Recordings: ASSETS.md `amb_*`.
import type { AmbienceSpec, ZoneAmbience } from '../../shared/packs/types';

export const AMB: Record<string, ZoneAmbience> = {
  downtown: { day: { amb_city: 0.6 }, night: { amb_city: 0.35, amb_night: 0.2 } },
  westdallas: { day: { amb_city: 0.25, amb_wind: 0.3 }, night: { amb_night: 0.8 } },
  industrial: { day: { amb_city: 0.35, amb_wind: 0.45 }, night: { amb_wind: 0.35, amb_night: 0.4 } },
  bottoms: { day: { amb_wind: 0.5 }, night: { amb_night: 1 } },
};

export const AMBIENCE: AmbienceSpec = {
  water: { sound: 'amb_shore', gain: 0.5 },
  crowd: { sound: 'amb_crowd', gain: 0.5 },
  high: { sound: 'amb_wind', gain: 0.5 },
};
