// The time of year on the client (shared/calendar.ts), for whatever follows the seasons: the
// foliage, snow on the ground. The game sets it from each snapshot's calendar day and the clock
// (game.ts); the `month` cheat moves it at once. Read it with currentSeason().
import { coldOf, dateOf, type Season } from '../../shared/calendar';

export interface SeasonNow {
  /** 1-12. */
  month: number;
  season: Season;
  /** How far through the year: 0 the start of 1 January, smooth through each day. */
  yearT: number;
  /** 0 at midsummer to 1 at midwinter, smoothly (a cosine through the year, coldest mid-January). */
  cold: number;
}

let now: SeasonNow = at(0, 0);

function at(cday: number, minutes: number): SeasonNow {
  const d = dateOf(cday, minutes);
  return { month: d.month, season: d.season, yearT: d.yearT, cold: coldOf(d.yearT) };
}

/** The game: the calendar day (snapshot `cd`) and the clock's minutes, every frame. */
export function setSeason(cday: number, minutes: number): SeasonNow {
  return (now = at(cday, minutes));
}

/** The time of year now. */
export function currentSeason(): SeasonNow {
  return now;
}

// Replaced by every authoritative snapshot, including when joining a different room.
let awake = false;
export function setAwakened(value: boolean) { awake = value; }
export function awakened() { return awake; }
