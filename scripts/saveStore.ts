// The checks' window on saved games: the process's memory store (src/server/db/memoryStore.ts), which
// every room and lobby made without a store of its own keeps its saves in. A room's save is there the
// moment `persist()` returns.
import { memoryStore } from '../src/server/db/memoryStore';
import { saveText } from '../src/server/db/saveBody';
import { loadable, parseSave, type RoomSave } from '../src/server/persist';
import { UNIVERSE } from '../src/shared/packs';

export const store = memoryStore();

/** A room's save as it would open: the current one, else the previous, if it's of this save version
 *  and universe (and seed, when given). */
export function loadRoom(code: string, seed?: number): RoomSave | null {
  for (const slot of ['current', 'previous'] as const) {
    const s = store.savesSync(code).find((x) => x.slot === slot);
    const data = s && parseSave(saveText(s.body));
    if (data && loadable(data, seed)) return data;
  }
  return null;
}

/** A save put in as it is (an old version's, another universe's: whatever the check stages). */
export function saveRoom(code: string, save: Omit<Partial<RoomSave>, 'version'> & { universe?: string; version?: number }): void {
  store.putSync(code, save.universe ?? 'bayhaven', JSON.stringify(save), save.version);
}

/** The latest readable save of a room, whatever its version or universe. */
export const readRoom = (code: string): Partial<RoomSave> | null => store.parsedSync(code) as Partial<RoomSave> | null;

/** Which universe a saved game belongs to (null: none saved). */
export const savedUniverse = (code: string): string | null => store.worldSync(code)?.universe ?? null;

/** Once every write a room has queued has landed (a second write for the same character or world waits
 *  for the first, even in memory: writeQueue.ts). */
export const settled = () => new Promise<void>((done) => setTimeout(done, 0));

/** A character's fate and start-over time as the store keeps them (this universe's). */
export const fateOf = (id: string) => store.fateSync(id, UNIVERSE.id);
export const startedOverAt = (id: string) => store.startOverSync(id, UNIVERSE.id);
/** What the lobby would read for a character joining `code` (Room.join's pass). */
export const passFor = (id: string, code: string) => store.joinPassSync(id, UNIVERSE.id, code);

/** A save's slot as raw text (a check damaging or inspecting it). */
export const slotText = (code: string, slot: 'current' | 'previous'): string | undefined => {
  const s = store.savesSync(code).find((x) => x.slot === slot);
  return s && saveText(s.body);
};
