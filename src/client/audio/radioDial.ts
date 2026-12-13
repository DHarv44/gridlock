// Which stations are on the dial this month: a station with no songs to play in the game's month
// (shared/radioSeason.ts: Holiday FM outside its holidays) is left out of every station list, the
// car radio's (audio/radio.ts), the bars' (venueMusic.ts) and the Car radio setting's
// (radioDefault.ts). The radio hands over the listing when it loads it; until then every station is.
import type { StationList } from '../../shared/radioSchedule';
import { inSeason } from '../../shared/radioSeason';
import { awakened, currentSeason } from '../game/season';

let lists: Record<string, StationList> | null = null;

/** The radio listing (/api/radio), as loaded. */
export function setListing(stations: Record<string, StationList>): void { lists = stations; }

/** A station has something to play in `month` (the game's, by default). */
export function onDial(id: string, month = currentSeason().month): boolean {
  if (!lists) return true;
  return !!lists[id]?.songs.some((t) => inSeason(t.file, month, awakened()));
}
