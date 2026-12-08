// Select one complete save, never a world's objects from one checkpoint and its clock from another.
import { existsSync } from 'node:fs';
import { UNIVERSE } from '../shared/packs';
import { archiveRoomSaves, roomFile, roomSaveCandidates, type RoomSave, SAVE_VERSION } from './persist';
import { savedCalendar, type SavedCalendar } from './savedCalendar';

/** Safe to show at the lobby boundary. Disk errors themselves are logged, not sent to a browser. */
export class RoomRecoveryError extends Error {}

export interface RecoveredRoom {
  save: RoomSave | null;
  stale: Partial<RoomSave> | null;
  calendar?: SavedCalendar;
  notice?: string;
}

export const missingRoomMessage = (code: string): string =>
  `No readable save for ${code}. Check the server's save folder or restore a backup. Continue has not created a new world.`;

/** A compatible primary wins; then a compatible backup; then an older layout's complete checkpoint
 *  for settlement and calendar recovery. A new game is allowed only when explicitly requested and
 *  no old save file exists. The lobby checks host records before marking a request as new; a new
 *  creator's record may already be written when its worker starts. Continue is rechecked here. */
export function recoverRoomSave(code: string, seed: number, requireSave = false): RecoveredRoom {
  const existed = existsSync(roomFile(code)) || existsSync(roomFile(code) + '.bak');
  let stale: { data: Partial<RoomSave>; calendar: SavedCalendar; backup: boolean } | undefined;
  let readAny = false;
  for (const candidate of roomSaveCandidates(code)) {
    const { data, backup } = candidate;
    readAny = true;
    if (data.universe !== undefined && data.universe !== UNIVERSE.id) {
      if (!backup) throw new RoomRecoveryError(`${code} belongs to another universe. Its save has not been replaced.`);
      continue;
    }
    // Never downgrade a newer build's world using an old backup or a settlement reset.
    if (data.version !== undefined && (!Number.isSafeInteger(data.version) || data.version < 1 || data.version > SAVE_VERSION)) {
      if (!backup) throw new RoomRecoveryError(`${code} needs a compatible server version. Its save has not been replaced.`);
      continue;
    }
    const calendar = savedCalendar(data);
    if (!calendar) continue;
    if (data.version === SAVE_VERSION && data.universe === UNIVERSE.id && data.seed === seed) {
      if (!backup) return { save: data as RoomSave, stale: null, calendar };
      archiveRoomSaves(code);
      console.warn(`[persist] ${code}: recovered compatible backup (${roomFile(code)}.bak).`);
      return { save: data as RoomSave, stale: null, calendar,
        notice: 'Recovered this game from its backup, including its saved date and clock. Progress may be from that earlier checkpoint.' };
    }
    stale ??= { data, calendar, backup };
  }
  if (stale) {
    archiveRoomSaves(code);
    const reason = stale.data.version !== SAVE_VERSION ? 'save version' : 'city seed';
    console.warn(`[persist] ${code}: rebuilding for ${reason}; retaining the saved calendar from ${roomFile(code)}${stale.backup ? '.bak' : ''}.`);
    return { save: null, stale: stale.data, calendar: stale.calendar,
      notice: 'The city was rebuilt for this update. Its saved date, clock and month length were kept; purchased belongings were settled.' };
  }
  if (readAny) throw new RoomRecoveryError(`${code}'s saved calendar is invalid. Restore a valid backup; the world has not been replaced.`);
  if (requireSave || existed) throw new RoomRecoveryError(missingRoomMessage(code));
  return { save: null, stale: null };
}
