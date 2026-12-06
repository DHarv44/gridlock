// Deleting a saved game (the Games screen, front/screens/gameList.ts): its host's choice, only while
// nobody's in it. Its world goes for good; what anyone bought there doesn't. As when a world starts
// over (server/reset.ts settle), their places are refunded, their bought things put in a safe
// deposit box and their own cars in storage, but with the world gone they're handed over to the
// character: a file of theirs beside the rooms, taken into the next game they join (Room.join:
// deliverHandover), with the usual notes. The game's record (persist.ts GameRecord) stays, marked
// deleted, so its code is never opened again and everyone's lists drop it (GET /api/games/about).
import type { IncomingMessage, ServerResponse } from 'node:http';
import { readFileSync, renameSync, rmSync } from 'node:fs';
import { RULES, type SavedPlaced, UNIVERSE } from '../shared/packs';
import { cleanGameName } from '../shared/roomSettings';
import type { Player } from './game/entities';
import type { World } from './game/world';
import type { Stashes } from './game/items/stashes';
import { loadGrid } from './game/items/gearSave';
import type { Registration } from './game/vehicleRegistry';
import { characterPath, readCharacterFile, readGameRecord, readRoomSave, removeRoomSave, writeCharacterFile, writeGameRecord } from './persist';
import { settle } from './reset';

const KIND = 'handover';
const CHARACTER = 'character:';

/** What a deleted game held for a character, till they next join a game. */
export interface Handover { refund: number; notes: string[]; stashes: [string, SavedPlaced[]][]; vehicles: Registration[] }

/** Records who started a brand-new game. */
export const recordHost = (code: string, id: string): void => writeGameRecord(code, { host: id });

/** Whether the game under this code was deleted. */
export const gameGone = (code: string): boolean => !!readGameRecord(code)?.deleted;

/** The character who hosts the game: who started it; for a game from before that was kept, the first
 *  character to have played in it (its save's first profile: the creator joins first), kept from then
 *  on. Null when nobody can tell (no save, or only guests). */
export function hostOf(code: string): string | null {
  const rec = readGameRecord(code);
  if (rec?.host || rec?.deleted) return rec.host ?? null;
  const first = Object.keys(readRoomSave(code)?.profiles ?? {}).find((k) => k.startsWith(CHARACTER));
  if (!first) return null;
  const host = first.slice(CHARACTER.length);
  writeGameRecord(code, { ...rec, host });
  return host;
}

/** Which of these games the character hosts, and which were deleted (the Games screen). An older
 *  game's host is worked out from its save (a few MB), one at a time, letting the lobby's sockets in
 *  between; then it's kept. */
export async function aboutGames(id: string, codes: string[]): Promise<{ hosted: string[]; gone: string[] }> {
  const hosted: string[] = [], gone: string[] = [];
  for (const code of codes) {
    const rec = readGameRecord(code);
    if (rec?.deleted) { gone.push(code); continue; }
    if (!rec?.host) await new Promise((r) => setImmediate(r));
    if (hostOf(code) === id) hosted.push(code);
  }
  return { hosted, gone };
}

/** The game's save settled and handed over to its players' characters, then removed; its record marked
 *  deleted. Why not, when there's no save of this universe to delete. */
export function deleteSaved(code: string, name: string): string | null {
  const save = readRoomSave(code);
  if (!save) return 'That game isn\'t saved on this server.';
  const universe = save.universe ?? UNIVERSE.id;
  if (universe !== UNIVERSE.id) return 'Only Bayhaven games can be deleted here.';
  const s = settle(save, `${name} was deleted`);
  const per = new Map<string, Handover>();
  const of = (key: string): Handover | null => {
    if (!key.startsWith(CHARACTER)) return null; // a guest has no character to carry it
    const id = key.slice(CHARACTER.length);
    return per.get(id) ?? per.set(id, { refund: 0, notes: [], stashes: [], vehicles: [] }).get(id)!;
  };
  for (const [key, p] of Object.entries(s.profiles)) {
    if (!p.refund && !p.notes?.length) continue;
    const h = of(key);
    if (h) { h.refund += p.refund ?? 0; h.notes.push(...p.notes ?? []); }
  }
  for (const [key, rows] of s.stashes) of(key.split('|')[0])?.stashes.push([key, rows]);
  for (const r of s.vehicles) of(r.owner.slice('player:'.length))?.vehicles.push(r);
  // Onto the disk before the save goes: a crash between leaves the game, never loses what's owed.
  for (const [id, h] of per) {
    const was = readCharacterFile<Handover>(KIND, id, universe);
    writeCharacterFile(KIND, id, was ? { refund: was.refund + h.refund, notes: [...was.notes, ...h.notes], stashes: [...was.stashes, ...h.stashes], vehicles: [...was.vehicles, ...h.vehicles] } : h, universe);
  }
  writeGameRecord(code, { ...readGameRecord(code), deleted: Date.now(), name });
  removeRoomSave(code);
  return null;
}

/** What deleted games hold for this character, taken (claimed by a rename: only one game gets it). */
export function takeHandover(id: string): Handover | null {
  const path = characterPath(KIND, id, UNIVERSE.id), claim = `${path}.${process.pid}.${Date.now()}.claim`;
  try { renameSync(path, claim); } catch { return null; }
  try { return JSON.parse(readFileSync(claim, 'utf8')) as Handover; } catch { return null; } finally { rmSync(claim, { force: true }); }
}

/** A joining player's handover, into this game: the refund into the bank, the things into their safe
 *  deposit box (any bank), their cars into storage, and each told what happened. */
export function deliverHandover(w: World, stashes: Stashes, pl: Player, h: Handover): void {
  pl.bank += Math.max(0, h.refund);
  for (const [key, rows] of h.stashes) {
    const m = /\|(\d+)x(\d+)$/.exec(key);
    stashes.deposit(pl.ownerKey, loadGrid(rows, m ? [Number(m[1]), Number(m[2])] : RULES.stashGrid).at.map((p) => p.t));
  }
  w.registry.adopt(h.vehicles.map((r) => ({ ...r, owner: 'player:' + pl.ownerKey })));
  for (const note of h.notes) w.notify('money', note, pl);
}

/** The lobby's side: deleting a game (null: done; or why not). */
export interface GameBooks {
  deleteGame(code: string, id: string, name: string): Promise<string | null>;
}

const cleanCode = (c: unknown) => String(c ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
const cleanId = (c: unknown) => String(c ?? '').replace(/[^\w-]/g, '').slice(0, 40);

/** POST /api/games/delete `{ code, id, name }`: 200 `{ ok }`, or `{ error }` saying why not.
 *  GET /api/games/about?id=&codes=: `{ hosted, gone }`, those of the codes the character hosts, and
 *  those deleted. */
export function gamesRoute(req: IncomingMessage, res: ServerResponse, url: URL, books: GameBooks): boolean {
  const answer = (code: number, body: object) => {
    res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (url.pathname === '/api/games/about') {
    const id = cleanId(url.searchParams.get('id'));
    const codes = (url.searchParams.get('codes') ?? '').split(',').map(cleanCode).filter((c) => c.length === 4).slice(0, 50);
    void (id ? aboutGames(id, codes) : Promise.resolve({ hosted: [], gone: [] })).then(
      (about) => answer(200, about), () => answer(500, { hosted: [], gone: [] }));
    return true;
  }
  if (url.pathname !== '/api/games/delete') return false;
  if (req.method !== 'POST') { answer(405, { error: 'POST only.' }); return true; }
  let body = '';
  req.setEncoding('utf8');
  req.on('data', (d: string) => { body += d; if (body.length > 1024) req.destroy(); });
  req.on('end', () => {
    let m: { code?: unknown; id?: unknown; name?: unknown };
    try { m = JSON.parse(body); } catch { answer(400, { error: 'No such game.' }); return; }
    const code = cleanCode(m?.code), id = cleanId(m?.id);
    if (code.length !== 4 || !id) { answer(400, { error: 'No such game.' }); return; }
    const name = cleanGameName(m?.name) || `Game ${code}`;
    books.deleteGame(code, id, name).then(
      (why) => answer(why ? 409 : 200, why ? { error: why } : { ok: true }),
      (e) => { console.error(`[lobby] deleting ${code} failed:`, e); answer(500, { error: 'That game couldn\'t be deleted just now.' }); });
  });
  return true;
}
