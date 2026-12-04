// A jukebox's catalogue: every song on the music stations (packs RADIO, talk stations never), the
// radio's own files, so there's no audio of its own. Server and client build it from the same radio
// listing (server radio.ts playlists, client /api/radio), and a song is picked by its code: the
// station's place in RADIO and the song's in that station's list.
import { RADIO } from './packs';
import type { StationList } from './radioSchedule';

export interface JukeboxSong { code: number; st: string; file: string; title: string; artist?: string; album?: string; dur: number }

const PER = 100000;
export const songCode = (station: number, song: number) => station * PER + song;

/** The catalogue, station by station (the sections the jukebox's browser shows). */
export function jukeboxCatalogue(lists: Record<string, StationList>): { station: string; name: string; songs: JukeboxSong[] }[] {
  return RADIO.flatMap((s, si) => {
    if (s.talk) return [];
    const songs = (lists[s.id]?.songs ?? []).flatMap((t, ti) => (t.dur > 0
      ? [{ code: songCode(si, ti), st: s.id, file: t.file, title: t.title ?? t.file.replace(/\.[^.]+$/, ''), ...(t.artist ? { artist: t.artist } : {}), ...(t.album ? { album: t.album } : {}), dur: t.dur }]
      : []));
    return songs.length ? [{ station: s.id, name: s.name, songs }] : [];
  });
}

/** The song a code names, if it's there. */
export function songOf(lists: Record<string, StationList>, code: number): JukeboxSong | null {
  const si = Math.floor(code / PER), ti = code % PER, s = RADIO[si];
  const t = s && !s.talk ? lists[s.id]?.songs[ti] : undefined;
  return t && t.dur > 0 ? { code, st: s.id, file: t.file, title: t.title ?? t.file.replace(/\.[^.]+$/, ''), ...(t.artist ? { artist: t.artist } : {}), ...(t.album ? { album: t.album } : {}), dur: t.dur } : null;
}
