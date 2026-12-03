// A venue's radio that shuffles between stations (packs PropertySpec `shuffle`: a bar): a song off
// one station, then one off another, every station getting its turn each round, each station's
// songs in their own shuffled order, and no commercials. Worked
// out from the clock and the venue's key like a station's broadcast (radioSchedule.ts), so everyone
// in the room hears the same song at the same second.
import type { OnAir, StationList } from './radioSchedule';
import { Rng } from './rng';

/** The mix is dealt afresh every BLOCK seconds (a song running over the turn is cut short). */
const BLOCK = 4 * 3600;

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** What the venue `key`, shuffling between `stations`, plays at Unix time `t` (seconds), and the
 *  station it comes from; null if none of them has songs. */
export function mixAir(key: string, stations: string[], lists: Record<string, StationList>, t: number): { station: string; air: OnAir } | null {
  const live = stations.filter((s) => lists[s]?.songs.some((x) => x.dur > 0));
  if (!live.length) return null;
  const block = Math.floor(t / BLOCK);
  const rng = new Rng(hash(key) ^ Math.imul(block, 0x9e3779b1));
  const decks = new Map<string, number[]>(), played = new Map<string, number>();
  let at = block * BLOCK, round: string[] = [], last = '';
  const play = (station: string, file: string, dur: number, ad: boolean) =>
    t < at + dur ? { station, air: { file, dur, offset: t - at, endsAt: at + dur, ad } } : ((at += dur), null);
  for (let guard = 0; guard < 10000; guard++) {
    // Every station once a round, in a fresh order, never the same one twice running.
    if (!round.length) {
      round = rng.shuffle([...live]);
      if (round.length > 1 && round[0] === last) round.push(round.shift()!);
    }
    const s = round.shift()!, list = lists[s];
    last = s;
    let deck = decks.get(s);
    if (!deck?.length) {
      decks.set(s, (deck = rng.shuffle([...list.songs.keys()].filter((i) => list.songs[i].dur > 0))));
      // Dealt again: not the song it just played first.
      if (deck.length > 1 && deck[0] === played.get(s)) deck.push(deck.shift()!);
    }
    const k = deck.shift()!, song = list.songs[k];
    played.set(s, k);
    const now = play(s, song.file, song.dur, false);
    if (now) return now;
  }
  return null;
}
