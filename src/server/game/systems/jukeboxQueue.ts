// A jukebox's queue rules, the way bar jukeboxes keep one regular from owning the night:
// - songs paid to play next go first, in the order they were paid for;
// - the rest take turns between the people who picked them (everyone's first song, then everyone's
//   second...), so ten picks from one player don't push everybody else back ten songs;
// - one song can't wait twice, and a song that's just played can't come back for a while;
// - one player can only have so many songs waiting.
// Kept with the room's save (persist.ts), times as "how long ago", so a closed room picks up where
// it left off. The system that runs the boxes is jukebox.ts.
import type { JukeboxPick } from '../../../shared/protocol';
import type { JukeboxSong } from '../../../shared/jukebox';

/** Songs one player may have waiting on one box; how soon a song can play again (ms). */
export const PER_PLAYER = 5, AGAIN_MS = 20 * 60_000;

export interface Queued extends JukeboxPick { song: JukeboxSong; /** Who picked it (their save key). */ who: string; seq: number; /** When it was paid to play next. */ paid?: number }
export interface Box { now: (Queued & { start: number }) | null; queue: Queued[]; /** Songs played lately: code → when they started. */ recent: Map<number, number> }

/** The box's queue in playing order. */
export function order(q: Queued[]): Queued[] {
  const paid = q.filter((x) => x.next).sort((a, b) => (a.paid ?? 0) - (b.paid ?? 0) || a.seq - b.seq);
  const rest = q.filter((x) => !x.next).sort((a, b) => a.seq - b.seq);
  const round = new Map<Queued, number>(), count = new Map<string, number>();
  for (const x of rest) { const n = count.get(x.who) ?? 0; round.set(x, n); count.set(x.who, n + 1); }
  rest.sort((a, b) => round.get(a)! - round.get(b)! || a.seq - b.seq);
  return [...paid, ...rest];
}

/** Why a song can't go on (null: it can). */
export function refusal(box: Box, code: number, now: number): 'queued' | 'recent' | null {
  if (box.now?.song.code === code || box.queue.some((q) => q.song.code === code)) return 'queued';
  const at = box.recent.get(code);
  return at !== undefined && now - at < AGAIN_MS ? 'recent' : null;
}

/** How many more songs this player may queue on the box. */
export const roomFor = (box: Box, who: string) => Math.max(0, PER_PLAYER - box.queue.filter((q) => q.who === who).length);

/** A box as saved: songs by code, times as ms ago. */
export interface SavedBox { id: number; now?: SavedSong & { ago: number }; queue: SavedSong[]; recent: [number, number][] }
interface SavedSong { k: number; by: string; who: string; seq: number; next?: boolean; paid?: number }

const song = (q: Queued): SavedSong => ({ k: q.song.code, by: q.by, who: q.who, seq: q.seq, ...(q.next ? { next: true, paid: q.paid } : {}) });

export function saveBox(id: number, box: Box, now: number): SavedBox {
  return {
    id, queue: box.queue.map(song), recent: [...box.recent].map(([k, at]) => [k, now - at]),
    ...(box.now ? { now: { ...song(box.now), ago: now - box.now.start } } : {}),
  };
}

export function loadBox(s: SavedBox, songOf: (code: number) => JukeboxSong | null, now: number): Box {
  const back = (x: SavedSong): Queued | null => {
    const sg = songOf(x.k);
    return sg ? { song: sg, k: sg.code, title: sg.title, ...(sg.artist ? { artist: sg.artist } : {}), by: x.by, who: x.who, seq: x.seq, ...(x.next ? { next: true, paid: x.paid } : {}) } : null;
  };
  const playing = s.now ? back(s.now) : null;
  return {
    now: playing && s.now ? { ...playing, start: now - s.now.ago } : null,
    queue: s.queue.map(back).filter((q): q is Queued => !!q),
    recent: new Map(s.recent.map(([k, ago]) => [k, now - ago])),
  };
}
