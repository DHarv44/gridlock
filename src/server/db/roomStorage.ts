// How a room keeps things: what it hands the store, wherever it runs. A room in its own thread posts
// them to the main thread (roomWorker.ts: its saves gzipped there first, off the tick); a room in
// this thread (the checks) calls the store directly (directStorage). Rooms never wait on a store
// except for a save, and never read one: the lobby reads what they need before they open or seat
// anyone (RoomEnv, JoinPass).
import { UNIVERSE } from '../../shared/packs';
import { memoryStore } from './memoryStore';
import type { Store } from './store';
import { joinParts } from './saveBody';
import type { CharacterFate, CharacterWrite, SaveSlot, SaveTexts, WorldSave } from './types';
import { characterKey, queueWrite, worldKey } from './writeQueue';

/** What a world save carries besides the world: settled in the same transaction. */
export type SaveExtras = Pick<WorldSave, 'rotate' | 'characters' | 'handovers' | 'mode' | 'cheated' | 'version' | 'holdings'>;

export interface RoomStorage {
  /** The world's save (its parts' text), with what it settles; resolves once it's kept. */
  saveWorld(texts: SaveTexts, extras: SaveExtras): Promise<void>;
  /** A character's progress (as they leave), kept in order with the rest of theirs. */
  character(write: CharacterWrite): void;
  fate(id: string, fate: CharacterFate): void;
  startedOver(id: string, at: number): void;
}

/** What a room opens with, read by the lobby from the store. */
export interface RoomEnv {
  saves: SaveSlot[];
  /** When each character who has played here last started over (only those who have). */
  startOvers: Record<string, number>;
  storage: RoomStorage;
}

/** A room in this thread keeping things in `store` itself (in order: writeQueue.ts). */
export function directStorage(store: Store, code: string): RoomStorage {
  return keeper(store, code, UNIVERSE.id, (texts: SaveTexts) => ({ body: { json: joinParts(texts) } }));
}

/** What keeps a room's things in the store, on the main thread: its saves in order, each character's
 *  writes in order (a join waits for them: writeQueue.ts). `body`: the save as the store takes it. */
export function keeper<B>(store: Store, code: string, universe: string, body: (b: B) => Pick<WorldSave, 'body' | 'raw'>): {
  saveWorld(b: B, extras: SaveExtras): Promise<void>; character(w: CharacterWrite): void; fate(id: string, f: CharacterFate): void; startedOver(id: string, at: number): void;
} {
  // The memory store keeps everything the moment it's called, so calls land in the order they're made
  // (and a check reads a save straight back, however many it made in a row); the database's are queued.
  const inOrder = (key: string, what: string, write: () => Promise<void>): Promise<void> => {
    if (store.kind !== 'memory') return queueWrite(key, what, write);
    const run = write();
    run.catch((err) => console.error(`[store] ${what} failed:`, err));
    return run;
  };
  const ofCharacter = (id: string, what: string, write: () => Promise<void>) => void inOrder(characterKey(universe, id), what, write).catch(() => {});
  return {
    saveWorld: (b, extras) => inOrder(worldKey(code), `saving ${code}`, () => store.saveWorld({ code, universe, ...body(b), ...extras })),
    character: (w) => ofCharacter(w.id, 'keeping a character', () => store.writeCharacter(w)),
    fate: (id, f) => ofCharacter(id, 'keeping a fate', () => store.setFate(id, universe, f)),
    startedOver: (id, at) => ofCharacter(id, 'keeping a start-over', () => store.markStartedOver(id, universe, at)),
  };
}

/** A room made in this thread with no lobby (the checks): its saves and books from the process's
 *  memory store, read now. */
export function localEnv(code: string): RoomEnv {
  const store = memoryStore();
  return { saves: store.savesSync(code), startOvers: store.startOversSync(code), storage: directStorage(store, code) };
}
