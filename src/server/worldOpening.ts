// Opening a game's world for the lobby once admission's let it through: recorded if it's new, leased
// to this server (a deploy's old one may still hold it), its saves read from the store, and its room
// started (in its own thread with its universe, or in this one for the checks).
import { RULES, type Universe } from '../shared/packs';
import { directStorage } from './db/roomStorage';
import { gzBytes } from './db/saveBody';
import type { Store } from './db/store';
import type { WorldRecord } from './db/types';
import { LocalRoom, type RoomHost } from './roomHost';
import { RoomRecoveryError } from './roomRecovery';
import { WorkerRoom } from './workerRoom';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

/** A four-letter code no game has (`inUse`: running or opening here). */
export async function newCode(store: Store, inUse: (code: string) => boolean): Promise<string> {
  for (;;) {
    let c = '';
    for (let i = 0; i < 4; i++) c += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    if (!inUse(c) && !await store.codeTaken(c)) return c;
  }
}

export interface WorldWanted { code: string; rec: WorldRecord | null; universe: string; host: string | null; mode?: string; month?: number; days?: number }

/** The world's room, running; or why it couldn't be opened (its saves are never replaced). */
export async function openWorld(store: Store, universes: Map<string, Universe> | null, w: WorldWanted): Promise<RoomHost | { error: string }> {
  const { code, rec, universe, host, mode, month, days } = w;
  if (!rec && !await store.createWorld(code, universe, host)) return { error: 'That code was just taken. Try again.' };
  if (!await store.leaseWorld(code)) return { error: 'That game is still being saved by the server before this one. Try again in a few seconds.' };
  const fresh = !rec;
  try {
    const [saves, startOvers] = await Promise.all([store.loadSaves(code), store.startOversIn(code)]);
    return universes
      ? new WorkerRoom({ code, universe, mode, month, days, requireSave: !fresh, startOvers, saves: saves.map((s) => ({ slot: s.slot, gz: gzBytes(s.body) })) }, store)
      : new LocalRoom(code, RULES.citySeed, mode, month, days, !fresh, { saves, startOvers, storage: directStorage(store, code) });
  } catch (err) {
    void store.releaseWorld(code).catch(() => {});
    console.error(`[server] could not open ${code}:`, err);
    return { error: err instanceof RoomRecoveryError ? err.message : `${code} couldn't be opened just now. Its save has not been replaced.` };
  }
}
