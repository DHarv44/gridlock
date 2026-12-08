// Bound world allocations before creating a worker. Joining a loaded room spends no allowance.
export interface RoomLimits {
  maxRooms: number;
  maxStartingRooms: number;
  opensPerMinute: number;
  opensPerPeerPerMinute: number;
}

const positive = (raw: string | undefined, fallback: number): number => {
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : fallback;
};

/** Invalid values fall back to bounded defaults; zero never means unlimited. */
export function roomLimits(env: NodeJS.ProcessEnv = process.env): RoomLimits {
  return {
    maxRooms: positive(env.GRIDLOCK_MAX_ROOMS, 8),
    maxStartingRooms: positive(env.GRIDLOCK_MAX_STARTING_ROOMS, 2),
    opensPerMinute: positive(env.GRIDLOCK_ROOM_OPENS_PER_MINUTE, 12),
    opensPerPeerPerMinute: positive(env.GRIDLOCK_PEER_ROOM_OPENS_PER_MINUTE, 4),
  };
}

export class RoomAdmission {
  // Only admitted opens are remembered, so the global allowance also bounds this array's size.
  private recent: { peer: string; at: number }[] = [];
  private readonly limits: RoomLimits;

  constructor(limits: RoomLimits = roomLimits()) { this.limits = { ...limits }; }

  /** New and reopened rooms both allocate worlds. Count idle/closing rooms until disposed.
   *  An admitted open that later fails still spends its rate allowance, preventing retry storms. */
  admit(peer: string, rooms: number, starting = 0, now = performance.now()): string | null {
    this.recent = this.recent.filter((r) => r.at > now - 60_000);
    if (rooms >= this.limits.maxRooms) return 'The server is at room capacity. Join an existing game or try again later.';
    if (starting >= this.limits.maxStartingRooms) return 'The server is starting other games. Try again shortly.';
    if (this.recent.length >= this.limits.opensPerMinute) return 'The server is opening too many games. Try again in a minute.';
    if (this.recent.filter((r) => r.peer === peer).length >= this.limits.opensPerPeerPerMinute) {
      return 'Too many games opened from this connection address. Try again in a minute.';
    }
    this.recent.push({ peer, at: now });
    return null;
  }
}
