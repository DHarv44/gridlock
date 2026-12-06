// Starting a character over (docs/RESET-CHARACTER.md): their name, look, voice and hardcore rules
// stay; everything they'd earned and bought goes, in every game (the one exception to "bought is
// owned": it's the player's own choice). The browser clears what it keeps (lobby/characterStore.ts
// startOver). The server records when, in a file of the character's own (as server/fate.ts keeps
// theirs), and each game clears what the character held in it from before then, the next time the
// game opens or they come into it (Room.clearStartedOver): their places go back on the market, unpaid
// (the same places server/reset.ts settles when a world starts over, without the refunds).
import type { IncomingMessage, ServerResponse } from 'node:http';
import { RULES } from '../shared/packs';
import { inside, lockedBy } from '../shared/hardcore';
import type { Census } from './game/census';
import { removeVehicle } from './game/factory';
import type { FirmBook } from './game/firmBook';
import type { HousingMarket } from './game/housing';
import type { Inventory } from './game/items/inventory';
import type { Placements } from './game/items/placements';
import { trunkVin } from './game/items/trunks';
import type { MovingOut } from './game/movingOut';
import type { OwnedServices } from './game/ownedServices';
import type { Rentals } from './game/rentals';
import type { SellowDeals } from './game/sellowDeals';
import type { Business } from './game/systems/business';
import type { Crews } from './game/systems/crews';
import type { Economy } from './game/systems/economy';
import type { World } from './game/world';
import type { ZooBook } from './game/zoo/zooBook';
import { fateOf } from './fate';
import { mkdirSync, renameSync } from 'node:fs';
import { dirname } from 'node:path';
import { characterPath, readCharacterFile, type SavedProfile, writeDurably } from './persist';

const KIND = 'reset';

/** When the character was last started over (epoch ms; 0: never). */
export const startedOverAt = (id: string): number => readCharacterFile<{ at?: number }>(KIND, id)?.at ?? 0;

/** Starts a character of `universe` over, from now; or why not: One Life has ended them, or they're
 *  serving time (Jail Time). Their rules stay as they are. */
export function startOver(id: string, universe: string, now = Date.now()): string | null {
  const fate = fateOf(id, universe);
  if (lockedBy(fate) === 'dead') return 'They\'re dead, and One Life is for good.';
  if (lockedBy(fate) === 'gone') return 'They checked out. They\'re done for good.';
  if (inside(fate, now)) return 'They\'re serving time. They can start over once they\'re out.';
  markStartedOver(id, universe, now);
  return null;
}

/** Records that everything the character held, in every game, goes from `now` (a start over, or
 *  checking out: server/checkOut.ts). On the disk itself before the browser's told (and clears its
 *  copy): a crash right after can't lose it (persist.ts writeDurably). */
export function markStartedOver(id: string, universe: string, now: number): void {
  const path = characterPath(KIND, id, universe), tmp = `${path}.${process.pid}.${now}.tmp`;
  mkdirSync(dirname(path), { recursive: true });
  writeDurably(tmp, JSON.stringify({ at: now }));
  renameSync(tmp, path);
}

/** What a game holds for its players (the room's books). */
export interface Holdings {
  world: World; census?: Census; profiles: Record<string, SavedProfile>;
  econ: Economy; business: Business; housing?: HousingMarket; rentals?: Rentals; firms: FirmBook; zoos: ZooBook;
  owned: OwnedServices; deals: SellowDeals; crews: Crews; placements: Placements; items: Inventory; movingOut: MovingOut;
}

/** Everything `key` held in this game goes: places back on the market (a lease of theirs ended,
 *  others' offers on their listings handed back), their crew, cars, stashes, safe deposit box and
 *  the things they'd set down (anyone else's on top of those going to that player's box), what the
 *  townsfolk felt about them; their profile here starts again, marked as cleared up to `at`. */
export function clearHoldings(r: Holdings, key: string, at: number): void {
  const w = r.world;
  // Their places, each the way its own sale leaves it (what's kept there is cleared below).
  r.rentals?.release(key);
  r.housing?.release(key);
  for (const [id, owner] of [...r.econ.owners]) if (owner === key) { r.econ.owners.delete(id); r.business.safes.delete(id); }
  r.firms.release(key);
  r.zoos.release(key);
  r.owned.release(key);
  r.deals.release(key);
  r.crews.release(key);
  for (const lot of r.placements.lotsOf(key)) r.movingOut.vacate(key, `${key}|-`, lot, '');
  // Their cars, and what's in the trunks.
  const vins = new Set<string>();
  for (const car of [...(w.registry.owned('player:' + key) ?? [])]) {
    vins.add(car.vin);
    const v = w.registry.liveVehicle(car.vin);
    if (v) removeVehicle(w, v); else w.registry.forget(car);
  }
  r.items.stashes.prune((k) => !k.startsWith(key + '|') && !vins.has(trunkVin(k) ?? ''));
  for (const res of r.census?.residents ?? []) { delete res.feelings?.[key]; delete res.spent?.[key]; }
  const name = r.profiles[key]?.name;
  r.profiles[key] = { ...(name ? { name } : {}), cash: RULES.startCash, garage: [], owned: [], felonies: {}, deaths: 0, reset: at };
}

/** POST /api/start-over `{ id, universe }` (the Characters screen): 200 `{ ok }`, or `{ error }`
 *  saying why not (in a game right now: the game would save the old progress back over it). */
export function startOverRoute(req: IncomingMessage, res: ServerResponse, url: URL, playing: (id: string) => boolean, universes: ReadonlySet<string>): boolean {
  if (url.pathname !== '/api/start-over') return false;
  const answer = (code: number, body: object) => {
    res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
    res.end(JSON.stringify(body));
  };
  if (req.method !== 'POST') { answer(405, { error: 'POST only.' }); return true; }
  let body = '';
  req.setEncoding('utf8');
  req.on('data', (d: string) => { body += d; if (body.length > 1024) req.destroy(); });
  req.on('end', () => {
    let m: { id?: unknown; universe?: unknown };
    try { m = JSON.parse(body); } catch { answer(400, { error: 'No such character.' }); return; }
    // (Cleaned as the lobby cleans a joining character's id: server/characters.ts.)
    const id = String(m?.id ?? '').replace(/[^\w-]/g, '').slice(0, 40), universe = String(m?.universe ?? '');
    if (!id || !universes.has(universe)) { answer(400, { error: 'No such character.' }); return; }
    if (playing(id)) { answer(409, { error: 'They\'re in a game right now. Leave it first.' }); return; }
    const why = startOver(id, universe);
    answer(why ? 409 : 200, why ? { error: why } : { ok: true });
  });
  return true;
}
