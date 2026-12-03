// The games the front end lists: public games (Multiplayer) and the ones you've been in (Games ›
// Recent), as the server sees them now (/api/rooms), and the record of recent games in this browser.
import type { RoomListing } from '../../shared/protocol';

const RECENT_KEY = 'gridlock.recent';
const KEEP = 8;

export interface Recent { code: string; at: number; who: string }

export function recentGames(): Recent[] {
  try {
    const raw = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]') as unknown;
    return Array.isArray(raw) ? (raw as Recent[]).filter((r) => r && typeof r.code === 'string') : [];
  } catch { return []; }
}

/** Notes a game just joined, newest first. */
export function rememberGame(code: string, who: string): void {
  const list = [{ code, at: Date.now(), who }, ...recentGames().filter((r) => r.code !== code)].slice(0, KEEP);
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch { /* private window */ }
}

/** Public games, or (with codes) those games whether public or not; [] when the server can't be reached. */
export async function fetchRooms(codes?: string[]): Promise<RoomListing[]> {
  try {
    const q = codes ? `?codes=${encodeURIComponent(codes.join(','))}` : '';
    const r = await fetch(`/api/rooms${q}`);
    return r.ok ? (await r.json()) as RoomListing[] : [];
  } catch { return []; }
}

/** A list that refreshes itself every few seconds while its screen is up; `changed` once per new list. */
export class LiveRooms {
  rooms: RoomListing[] = [];
  loaded = false;
  private next = 0;
  private key = '';
  private dirty = false;

  constructor(private codes?: () => string[]) {}

  /** For a screen's tick(): asks again when due; true when the list has changed since last asked. */
  tick(): boolean {
    const now = performance.now();
    if (now >= this.next) {
      this.next = now + 3000;
      const codes = this.codes?.();
      void (codes && !codes.length ? Promise.resolve([]) : fetchRooms(codes)).then((rooms) => {
        const key = JSON.stringify(rooms);
        if (key !== this.key || !this.loaded) { this.key = key; this.rooms = rooms; this.dirty = true; }
        this.loaded = true;
      });
    }
    const d = this.dirty;
    this.dirty = false;
    return d;
  }
}
