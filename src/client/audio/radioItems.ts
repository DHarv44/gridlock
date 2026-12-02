// The radio's broadcast items (what a deck holds) and where to fetch them, and the station each
// car's radio comes tuned to.
import { RADIO, UNIVERSE } from '../../shared/packs';
import type { OnAir } from '../../shared/radioSchedule';

/** The station a car's radio comes tuned to: scrambled from its id, so neighbouring cars differ, and
 *  the server's `salt`, so it changes each time the server starts. */
export function carStation(vid: number, salt: number): number {
  const v = (vid ^ salt) >>> 0;
  let h = Math.imul(v ^ (v >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) % Math.max(1, RADIO.length);
}

/** A scheduled item: what a deck holds, and when the broadcast starts and ends it. */
export interface Item { station: string; file: string; ad: boolean; start: number; endsAt: number }
export const itemOf = (station: string, a: OnAir): Item => ({ station, file: a.file, ad: a.ad, start: a.endsAt - a.dur, endsAt: a.endsAt });
// Songs are `file`, commercials `commercials/file`: encode each path segment.
export const srcOf = (it: Item) => `/radio/${encodeURIComponent(UNIVERSE.id)}/${encodeURIComponent(it.station)}/${it.file.split('/').map(encodeURIComponent).join('/')}`;
