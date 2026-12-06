// What Bayhaven sounds like on foot (client audio/ambience.ts): each zone's background by day and by
// night, and what follows what's round you. Recordings: ASSETS.md `amb_*`. Kept sparse and low:
// one or two beds at a time, never a wall of sound.
import type { AmbienceSpec, ZoneAmbience } from '../../shared/packs/types';

export const AMB: Record<string, ZoneAmbience> = {
  /** Downtown and midtown: the city's traffic hum, a little thinner at night. */
  city: { day: { amb_city: 1 }, night: { amb_city: 0.7, amb_night: 0.12 } },
  /** Shops and offices at the edge of the center. */
  commercial: { day: { amb_city: 0.8, amb_suburb: 0.2 }, night: { amb_city: 0.55, amb_night: 0.3 } },
  /** Apartment streets: some traffic, some birds; crickets after dark. */
  streets: { day: { amb_city: 0.45, amb_suburb: 0.5 }, night: { amb_city: 0.3, amb_night: 0.6 } },
  /** Houses and yards. */
  suburbs: { day: { amb_suburb: 0.9, amb_city: 0.15 }, night: { amb_night: 0.9 } },
  /** Yards and sheds: distant trucks, the wind across open lots. */
  industrial: { day: { amb_city: 0.6, amb_wind: 0.3 }, night: { amb_city: 0.4, amb_wind: 0.3, amb_night: 0.2 } },
  /** The harbor: gulls and water, quieter at night. */
  docks: { day: { amb_harbour: 0.9, amb_city: 0.25 }, night: { amb_harbour: 0.45, amb_wind: 0.3 } },
  park: { day: { amb_suburb: 1 }, night: { amb_night: 1 } },
  /** Out in the country: birds and the wind over the fields; crickets after dark. */
  country: { day: { amb_suburb: 0.8, amb_wind: 0.35 }, night: { amb_night: 1, amb_wind: 0.2 } },
  /** The army base out on the edge. */
  base: { day: { amb_wind: 0.5, amb_suburb: 0.3 }, night: { amb_wind: 0.4, amb_night: 0.6 } },
};

export const AMBIENCE: AmbienceSpec = {
  water: { sound: 'amb_shore', gain: 0.8 },
  crowd: { sound: 'amb_crowd', gain: 0.55 },
  high: { sound: 'amb_wind', gain: 0.6 },
};
