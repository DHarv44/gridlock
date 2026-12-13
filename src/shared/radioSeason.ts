// Songs kept for their months (Universe.radioMonths): a song filed in a holiday's folder
// ("Christmas/Ho.m4a", in the station's own folder or borrowed from another's) plays only in that
// holiday's months of the game's calendar (shared/calendar.ts), never by the real world's. A
// station left with no songs that month is off the dial. Everything that plays the stations' songs
// asks here: the car radio and the phone (client audio/radio.ts, snotify.ts), the bars' radios and
// jukeboxes (audio/venueMusic.ts, shared/jukebox.ts).
import { RADIO_MONTHS, UNIVERSE } from './packs';
import type { StationList } from './radioSchedule';

export function released(file: string, awake = false): boolean {
  return awake || !UNIVERSE.salvageStory?.songs.includes(file.split('/').pop()!);
}

/** A song file ("Song.m4a", "Christmas/Song.m4a") is played in `month` (1-12). */
export function inSeason(file: string, month: number, awake = false): boolean {
  if (!released(file, awake)) return false;
  const slash = file.indexOf('/');
  const folder = slash < 0 ? '' : file.slice(0, slash);
  return !folder || !Object.hasOwn(RADIO_MONTHS, folder) || RADIO_MONTHS[folder].includes(month);
}

/** The stations' lists as they're broadcast in `month`: the songs out of season left out (a list
 *  with none passed through as it is). */
export function seasonal(lists: Record<string, StationList>, month: number, awake = false): Record<string, StationList> {
  return Object.fromEntries(Object.entries(lists).map(([id, l]) => [id,
    l.songs.every((t) => inSeason(t.file, month, awake)) ? l : { ...l, songs: l.songs.filter((t) => inSeason(t.file, month, awake)) }]));
}
