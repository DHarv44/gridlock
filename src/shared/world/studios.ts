// The radio studios' looks and labels (StudioSpec; world/placegen.ts puts them in buildings): the
// colour of the sign and map pin, and what the map says is broadcast there.
import { RADIO } from '../packs';
import type { StudioSpec } from '../packs/types';

/** The studio's colour: its own, else its (first) station's. */
export const studioColor = (s: StudioSpec): string => s.color ?? RADIO.find((r) => r.id === s.stations[0])?.color ?? '#555555';

/** The names of the stations broadcast from it, in the radio's order. */
export const studioStations = (s: StudioSpec): string[] => RADIO.filter((r) => s.stations.includes(r.id)).map((r) => r.name);
