// Room save files: property ownership and player profiles survive server restarts. A room belongs
// to one universe (UNIVERSE.id); saves from another, or from an older save version, aren't loaded.
// On a hosted server, point GRIDLOCK_DATA at a persistent volume so rooms outlive redeploys.
import type { Census } from './game/census';
import { savedCalendar } from './savedCalendar';
import { createHash, randomUUID } from 'node:crypto';
import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, renameSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { type SavedGear, type SavedPlaced, UNIVERSE } from '../shared/packs';

/** Bumped when the save format changes, or the city is laid out differently so property ids move
 *  (v2: the universe; v3: highway and railway corridors through the blocks; v4: no highways;
 *  v5: the merge with TlKGames' fork: census, vehicle registry, game day, waterfronts;
 *  v6: campus sites, the Swiftbox fulfillment center's run of blocks; v7: the census as families
 *  with ages, professions and means; v10: every lot along a street, world/frontage.ts; v11: the
 *  fishing harbor's district and its premises; v12: back alleys through the deep blocks,
 *  world/alleys.ts; v13: town squares, world/squares.ts; v14: the civic offices facing them, the bank
 *  and a diner there too, world/placegen.ts; v15: homeless camps under the L and their people,
 *  world/camps.ts, game/campCensus.ts; v16: Bayhaven half as wide again, running on east into the
 *  country, world/worldSpec.ts MAP_W; v17: the country laid out there, suburbs to farmland, with
 *  plots kept for places to come, world/farms.ts, reserves.ts; v18: the schools, the children's
 *  home and the public works yard, which took lots and moved the places after them, 2026-12-06;
 *  v19: the speedway on its reserved plot, world/circuit.ts, 2026-12-06); older saves are left
 *  unread (what players bought is settled into their profiles: server/reset.ts). */
export const SAVE_VERSION = 19;

export interface SavedProfile { name?: string; cash: number; bank?: number; garage: number[]; owned: number[]; felonies?: Record<string, number>; crimes?: Record<string, number>; deaths: number; xp?: number; skills?: Record<string, number>; respect?: Record<string, number>; met?: string[]; gear?: SavedGear; cover?: import('../shared/packs/characters').CarCover;
  /** A horse owner's spare tack and grooming kit (server systems/tackStore.ts). */
  tack?: { id: string; colour: number }[]; groom?: boolean;
  /** What they've done to the sidewalk robots (server systems/roverTrouble.ts). */
  robots?: import('../shared/packs/characters').RobotRecord;
  /** What the tuning garage's done to their cars, one entry a car (server systems/carMods.ts). */
  mods?: import('../shared/packs/garageTypes').CarModsOf[];
  /** Owed from a reset (server/reset.ts): paid into the bank when they next join, with `notes` told them. */
  refund?: number; notes?: string[];
  /** Texts sent while they were away ([from, body]), delivered when they next join (game/movingOut.ts). */
  texts?: [string, string][];
  /** When this game last cleared what they held, their character started over (server/startOver.ts). */
  reset?: number }

export interface RoomSave {
  /** Deleted-game transfers already deposited into this room. */
  receivedTransfers?: string[];
  census?: Census;
  vehicles?: import('./game/vehicleRegistry').Registration[];
  version: typeof SAVE_VERSION;
  universe: string;
  seed: number;
  mode?: string;
  /** The host's server settings (shared/roomSettings.ts). */
  settings?: Partial<import('../shared/roomSettings').RoomSettings>;
  /** A cheat has been used in this game (World.cheated): it stays marked. */
  cheated?: boolean;
  gameDay?: number;
  /** Days the calendar runs ahead of the game day (World.calendarShift: a starting month, the `month` cheat). */
  calendarShift?: number;
  /** Older saves kept the month length here. New saves include it in settings. */
  daysPerMonth?: number;
  gameMinutes: number;
  /** Owned property: [property id, owner key, what it cost, its name] (the last two for a reset to
   *  refund it: server/reset.ts; saves before 2026-12-04 have only the first two). */
  owners: [number, string, number?, string?][];
  /** Business safes: [property id, dollars]. */
  safes?: [number, number][];
  /** What players keep at their properties (game/items/stashes.ts): [owner|place, the grid's things]. */
  stashes?: [string, SavedPlaced[]][];
  /** What players have put down in their rooms (game/items/placements.ts). */
  placed?: import('./game/items/placements').SavedThing[];
  /** The zoos' books (game/zoo/zooBook.ts). */
  zoos?: import('./game/zoo/zooBook').SavedZoo[];
  /** The districts' property markets and their recent days (game/sellestimate.ts). */
  estimates?: import('./game/sellestimate').SavedEstimates;
  /** Players' own listings, offers and money owed back (game/sellowDeals.ts). */
  deals?: import('./game/sellowDeals').SavedDeals;
  /** Owned services' books (game/ownedServices.ts: a ranch). */
  owned?: import('./game/ownedServices').SavedOwned[];
  /** Players' crews (game/systems/crews.ts): [member's key, crew id, name]. */
  crews?: [string, string, string][];
  /** Bail paid in full, owed back (game/systems/bail.ts): [payer's key, dollars, when, prisoner]. */
  bails?: [string, number, number, string][];
  /** The race offices' best-laps boards (game/systems/races.ts): course key → [name, seconds]. */
  races?: import('../shared/race').BestLaps;
  /** The bars' jukeboxes (game/systems/jukeboxQueue.ts): what's on, what's waiting, what played lately. */
  jukeboxes?: import('./game/systems/jukeboxQueue').SavedBox[];
  /** The arcade cabinets' high-score tables (game/systems/arcade.ts). */
  arcade?: import('./game/systems/arcade').SavedBoard[];
  profiles: Record<string, SavedProfile>;
}

/** The save folder, read each time rather than once at load: a check script sets GRIDLOCK_DATA after
 *  its static imports have run, and must still never touch the real ./data. */
const dataDir = (): string => process.env.GRIDLOCK_DATA ?? join(process.cwd(), 'data');

/** Where a room's save is kept. */
export const roomFile = (code: string) => join(dataDir(), `room-${code.replace(/[^A-Z0-9]/gi, '')}.json`);
const file = roomFile;

/** A room's save as it reads from disk: its file or, when that's damaged (cut short, garbled), the
 *  last good save kept beside it (`.bak`: every write keeps the one it replaces). A file that can't be
 *  read is never written over: it's moved aside (`.corrupt-<time>`) and kept, loudly; if it can't
 *  even be moved, this throws, so no room opens empty and saves over it. Null: no save at all (or
 *  neither could be read). */
export const missingFile = (err: unknown): boolean => (err as NodeJS.ErrnoException)?.code === 'ENOENT';

function readOptional(path: string): string | undefined {
  try { return readFileSync(path, 'utf8'); }
  catch (err) { if (!missingFile(err)) throw err; }
}

// A running room normally rotates the exact file it wrote. Recheck its content only when the
// file has changed on disk, so routine autosaves need no extra multi-megabyte parse.
const verified = new Map<string, string>();
function identity(path: string): string | undefined {
  const st = statSync(path, { throwIfNoEntry: false, bigint: true });
  return st && [st.dev, st.ino, st.size, st.ctimeNs, st.mtimeNs].join('/');
}

function readCandidate(path: string): Partial<RoomSave> | null {
  const stamp = identity(path);
  if (!stamp) return null;
  const raw = readOptional(path);
  if (raw === undefined) return null;
  try {
    const data = JSON.parse(raw);
    if (!data || !Number.isFinite(data.seed) || !Number.isFinite(data.gameMinutes)
        || !Array.isArray(data.owners) || !data.profiles || typeof data.profiles !== 'object'
        || Array.isArray(data.profiles)) throw new Error('missing room header, ownership list or profiles');
    verified.set(path, stamp);
    return data;
  } catch (err) {
    const aside = `${path}.corrupt-${Date.now()}-${randomUUID()}`;
    renameSync(path, aside);
    verified.delete(path);
    console.error(`[persist] DAMAGED SAVE: ${path} (${(err as Error).message}). Kept as ${aside}.`);
    return null;
  }
}

/** Primary first, then backup. Read lazily so a good primary never needs its backup parsed. */
export function* roomSaveCandidates(code: string): Generator<{ data: Partial<RoomSave>; backup: boolean }> {
  for (const backup of [false, true]) {
    const data = readCandidate(file(code) + (backup ? '.bak' : ''));
    if (data) yield { data, backup };
  }
}

function readSave(code: string): Partial<RoomSave> | null {
  for (const { data } of roomSaveCandidates(code)) return data;
  return null;
}

/** Preserve recovery inputs outside the rotating backup before a rebuild or backup recovery can
 *  save over them. Originals remain in place; an I/O failure aborts recovery rather than risking loss. */
export function archiveRoomSaves(code: string): void {
  const suffix = `.recovery-${Date.now()}-${randomUUID()}`;
  for (const path of [file(code), `${file(code)}.bak`]) {
    const raw = readOptional(path);
    if (raw !== undefined) writeDurably(path + suffix, raw);
  }
  syncDirectory(dirname(file(code)));
}

/** The room's save, if it's of this save version and universe. Throws only when a damaged save
 *  can't be moved aside (readSave). */
export function loadRoom(code: string, seed?: number): RoomSave | null {
  for (const { data } of roomSaveCandidates(code)) {
    if (data.version === SAVE_VERSION && data.universe === UNIVERSE.id
      && (seed === undefined || data.seed === seed) && savedCalendar(data)) return data as RoomSave;
  }
  return null;
}

/** A room save that can't be loaded (an older save version, another city's layout) as it was, for
 *  what players had in it to be settled (server/reset.ts); null if there's none of this universe. */
export function staleRoom(code: string): Partial<RoomSave> | null {
  const data = readSave(code);
  return data && (data.universe === undefined || data.universe === UNIVERSE.id) ? data : null;
}

/** Identify the saved universe even when its layout/version needs rebuilding. Read errors must
 *  reach the lobby, not masquerade as an absent save. Legacy untagged saves belong to this universe. */
export function savedUniverse(code: string): string | null {
  const data = readSave(code);
  return data ? (typeof data.universe === 'string' ? data.universe : data.universe === undefined ? UNIVERSE.id : null) : null;
}

/** A room's save as it is on disk, whatever its version or universe (server/deleteGame.ts). */
export const readRoomSave = (code: string): Partial<RoomSave> | null => readSave(code);

/** A room's save gone, and the last good one kept beside it (the game was deleted). */
export function removeRoomSave(code: string): void {
  rmSync(file(code), { force: true });
  rmSync(`${file(code)}.bak`, { force: true });
}

/** A game's own small record beside its save (server/deleteGame.ts): its host, the character who
 *  started it; once deleted, when and what it was called (its code is never opened again). */
export interface GameRecord { host?: string; deleted?: number; name?: string; settlement?: string; receivedTransfers?: string[] }
const recordFile = (code: string) => join(dataDir(), `game-${code.replace(/[^A-Z0-9]/gi, '')}.json`);

export function readGameRecord(code: string): GameRecord | null {
  const raw = readOptional(recordFile(code));
  if (raw === undefined) return null;
  const rec = JSON.parse(raw);
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) throw new Error('Invalid game record');
  return rec;
}

/** Make renamed entries durable before publishing a related file or answering the caller.
 * Windows' Node filesystem API cannot open directory handles for fsync. */
export function syncDirectory(dir: string): void {
  if (process.platform === 'win32') return;
  const fd = openSync(dir, 'r');
  try { fsyncSync(fd); } finally { closeSync(fd); }
}

export function writeAtomicJson(path: string, data: unknown): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.${randomUUID()}.tmp`;
  try { writeDurably(tmp, JSON.stringify(data)); renameSync(tmp, path); syncDirectory(dirname(path)); }
  finally { rmSync(tmp, { force: true }); }
}

export function writeGameRecord(code: string, rec: GameRecord): void {
  writeAtomicJson(recordFile(code), rec);
}

/** Whether any save file uses this code (so a new room never takes it), or a deleted game did. */
export const codeTaken = (code: string): boolean => existsSync(file(code)) || existsSync(`${file(code)}.bak`) || existsSync(recordFile(code));

/** Writes `data` to `tmp` and onto the disk itself (fsync: a crash or power cut right after can't
 *  leave the save renamed over its predecessor but never written). */
export function writeDurably(tmp: string, data: string): void {
  const fd = openSync(tmp, 'w');
  try { writeFileSync(fd, data); fsyncSync(fd); } finally { closeSync(fd); }
}

/** Puts a written save (`tmp`) in place as `f`, keeping the save it replaces as the last good one
 *  (`.bak`: readSave falls back on it). */
export function commitSave(f: string, tmp: string): void {
  const stamp = identity(f);
  if (stamp && (verified.get(f) === stamp || readCandidate(f))) renameSync(f, `${f}.bak`);
  renameSync(tmp, f);
  verified.set(f, identity(f)!);
}

export function saveRoom(code: string, save: RoomSave, mark?: (phase: string) => void): void {
  const f = file(code), tmp = `${f}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;
  try {
    const json = JSON.stringify(save);
    mark?.('Save encoding');
    mkdirSync(dataDir(), { recursive: true });
    writeDurably(tmp, json);
    commitSave(f, tmp);
    syncDirectory(dirname(f));
    mark?.('Save write');
  } catch (err) {
    rmSync(tmp, { force: true });
    throw err;
  }
}

interface CrapsWallet { receipt: string; cash: number; bank: number }

/** One replaceable checkpoint per character, shared by all room workers on the save volume. */
function walletPath(id: string): string {
  const key = createHash('sha256').update(JSON.stringify([UNIVERSE.id, id])).digest('hex');
  return join(dataDir(), `craps-${key}.json`);
}

export function recordCrapsWallet(id: string, wallet: CrapsWallet): void {
  mkdirSync(dataDir(), { recursive: true });
  const path = walletPath(id);
  const tmp = `${path}.${randomUUID()}.tmp`;
  writeFileSync(tmp, JSON.stringify(wallet));
  renameSync(tmp, path);
}

/** Where a character's own file of `kind` is kept. */
export const characterPath = (kind: string, id: string, universe: string) =>
  join(dataDir(), `${kind}-${createHash('sha256').update(JSON.stringify([universe, id])).digest('hex')}.json`);

/** A character's own file kept beside the rooms (`kind`: what it holds; server/fate.ts), keyed like
 *  the craps wallet (by this universe, unless `universe` says which: the lobby's thread serves
 *  them all); undefined when there's none, or it can't be read. */
export function readCharacterFile<T>(kind: string, id: string, universe = UNIVERSE.id): T | undefined {
  const path = characterPath(kind, id, universe);
  try { return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) as T : undefined; } catch { return undefined; }
}

export function writeCharacterFile(kind: string, id: string, data: unknown, universe = UNIVERSE.id): void {
  mkdirSync(dataDir(), { recursive: true });
  const path = characterPath(kind, id, universe);
  const tmp = `${path}.${randomUUID()}.tmp`;
  writeFileSync(tmp, JSON.stringify(data));
  renameSync(tmp, path);
}

export function recoverCrapsWallet(id: string, receipt: unknown): CrapsWallet | undefined {
  if (typeof receipt !== 'string' || receipt.length !== 36) return;
  const path = walletPath(id);
  if (!existsSync(path)) return;
  const saved: CrapsWallet = JSON.parse(readFileSync(path, 'utf8'));
  if (saved.receipt === receipt) return saved;
}
