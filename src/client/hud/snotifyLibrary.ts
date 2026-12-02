// Your Snotify library: liked songs and your own playlists (named, in your order), kept in this
// browser. Songs are kept by key (station/file), so a playlist survives the station lists changing;
// a song that's gone just drops out of it.
import { UNIVERSE } from '../../shared/packs';
import type { Song } from '../audio/snotify';

export interface Playlist { id: number; name: string; songs: string[] }
interface Saved { liked: string[]; playlists: Playlist[]; next: number }

const store = () => `gridlock.snotify.${UNIVERSE.id}`;
/** The longest playlist name. */
export const NAME_MAX = 28;

export class SnotifyLibrary {
  private data: Saved = { liked: [], playlists: [], next: 1 };

  constructor() {
    try {
      const d = JSON.parse(localStorage.getItem(store()) ?? 'null') as Saved | null;
      if (d && Array.isArray(d.liked) && Array.isArray(d.playlists)) this.data = { liked: d.liked, playlists: d.playlists, next: d.next ?? d.playlists.length + 1 };
    } catch { /* nothing saved */ }
  }

  private save(): void {
    try { localStorage.setItem(store(), JSON.stringify(this.data)); } catch { /* private window */ }
  }

  get playlists(): Playlist[] { return this.data.playlists; }
  playlist(id: number): Playlist | undefined { return this.data.playlists.find((p) => p.id === id); }

  isLiked(key: string): boolean { return this.data.liked.includes(key); }
  /** Liked songs, newest first (as the app lists them). */
  liked(all: Map<string, Song>): Song[] { return resolve(this.data.liked, all); }
  toggleLike(key: string): boolean {
    const i = this.data.liked.indexOf(key);
    if (i >= 0) this.data.liked.splice(i, 1); else this.data.liked.unshift(key);
    this.save();
    return i < 0;
  }

  songsOf(p: Playlist, all: Map<string, Song>): Song[] { return resolve(p.songs, all); }

  create(name: string): Playlist {
    const p = { id: this.data.next++, name: clean(name) || `My Playlist #${this.data.playlists.length + 1}`, songs: [] };
    this.data.playlists.push(p);
    this.save();
    return p;
  }

  rename(p: Playlist, name: string): void { p.name = clean(name) || p.name; this.save(); }

  remove(p: Playlist): void {
    this.data.playlists = this.data.playlists.filter((q) => q !== p);
    this.save();
  }

  /** Adds a song to the end (once: already there, nothing changes). True if it was added. */
  add(p: Playlist, key: string): boolean {
    if (p.songs.includes(key)) return false;
    p.songs.push(key);
    this.save();
    return true;
  }

  take(p: Playlist, key: string): void { p.songs = p.songs.filter((k) => k !== key); this.save(); }

  /** Moves a song up (-1) or down (+1) the playlist. */
  move(p: Playlist, key: string, by: number): void {
    const i = p.songs.indexOf(key), j = i + by;
    if (i < 0 || j < 0 || j >= p.songs.length) return;
    [p.songs[i], p.songs[j]] = [p.songs[j], p.songs[i]];
    this.save();
  }
}

const clean = (s: string) => s.replace(/[\u0000-\u001f]/g, '').trim().slice(0, NAME_MAX);
const resolve = (keys: string[], all: Map<string, Song>) => keys.flatMap((k) => { const s = all.get(k); return s ? [s] : []; });
