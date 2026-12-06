// Headless check of deleting a saved game (server/deleteGame.ts): only its host, the character who
// started it, can, and only once nobody's in it; a game from before hosts were kept goes by the first
// character who played in it. The world and its save go, its code is never opened again, and what
// its players bought there turns up in the next game each joins: places refunded into the bank,
// things in a safe deposit box, their own cars in storage, each told why.
// `npx tsx scripts/delete-games.ts`
import { EventEmitter } from 'node:events';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-delete-games-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Lobby } = await import('../src/server/lobby');
const { PROTOCOL_VERSION } = await import('../src/shared/protocol');
const { UNIVERSE, VEHICLES } = await import('../src/shared/packs');
const { characterPath, roomFile, writeGameRecord } = await import('../src/server/persist');
const { aboutGames, hostOf } = await import('../src/server/deleteGame');
type Room = import('../src/server/room').Room;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A socket stand-in: keeps what the server sends. */
class FakeWs extends EventEmitter {
  OPEN = 1; readyState = 1; bufferedAmount = 0; got: { t: string; reason?: string; text?: string }[] = [];
  send(d: string) { try { this.got.push(JSON.parse(d)); } catch { /* a binary frame */ } }
  ping() {}
  close() { this.readyState = 3; }
  terminate() { this.readyState = 3; }
}

const lobby = new Lobby();
const rooms = (lobby as unknown as { rooms: Map<string, { room: Room }> }).rooms;
const char = (id: string, name: string) => ({ id, universe: UNIVERSE.id, name, created: 1, lastPlayed: 1, cash: 100, bank: 0 });
/** A character into a game (`create`: a new one under that code; `resume`: back into a saved one). */
async function enter(id: string, name: string, room: string, how: { create?: boolean; resume?: boolean } = {}): Promise<FakeWs> {
  const ws = new FakeWs();
  lobby.attach(ws as never);
  ws.emit('message', JSON.stringify({ t: 'hello', v: PROTOCOL_VERSION, universe: UNIVERSE.id, name, room, ...how, char: char(id, name) }));
  await wait(60);
  return ws;
}
const welcomed = (ws: FakeWs) => ws.got.some((m) => m.t === 'welcome');
const playerOf = (code: string, id: string) => [...rooms.get(code)!.room.world.players.values()].find((p) => p.character?.id === id)!;

// Ann starts Test Town; Bob joins. Ann owns a place with cash in its safe; Bob has a thing in his
// deposit box and a car of his own.
const ann = await enter('dg-ann', 'Ann', 'DLGA', { create: true });
const bob = await enter('dg-bob', 'Bob', 'DLGA');
check(welcomed(ann) && welcomed(bob), 'Ann starts a game and Bob joins it');
const town = rooms.get('DLGA')!.room;
const prop = town.world.city.properties.findIndex((p, i) => i > 0 && !town.econ.owners.has(i) && !!p);
town.econ.owners.set(prop, 'character:dg-ann');
town.business.safes.set(prop, 7_000);
town.items.stashes.deposit('character:dg-bob', [{ u: 1, i: 0, n: 1, bought: true } as never]);
const model = VEHICLES.find((v) => !v.comesWhenCalled)!.id;
town.world.registry.adopt([{ vin: 'dg-car', model, color: 0, hp: 100, angle: 0, at: { x: 1, y: 1 }, parked: { x: 1, y: 1 },
  owner: 'player:character:dg-bob', taken: false, reported: false, disguised: false } as never]);
town.persist();

// 1. Nobody deletes a game with players in it; only its host deletes it.
const busy = await lobby.deleteGame('DLGA', 'dg-ann', 'Test Town');
check(!!busy && /right now/.test(busy) && existsSync(roomFile('DLGA')), `a game with players in it can't be deleted (${busy})`);
ann.emit('close'); bob.emit('close');
await wait(20);
const notHost = await lobby.deleteGame('DLGA', 'dg-bob', 'Test Town');
check(!!notHost && /host/.test(notHost) && existsSync(roomFile('DLGA')), `Bob, who only joined, can't delete it (${notHost})`);
check((await aboutGames('dg-bob', ['DLGA'])).hosted.length === 0 && (await aboutGames('dg-ann', ['DLGA'])).hosted[0] === 'DLGA', 'Ann is its host, Bob isn\'t');

// 2. Ann deletes it, empty: the save and the running world go, and the code with them.
const done = await lobby.deleteGame('DLGA', 'dg-ann', 'Test Town');
check(done === null, `Ann, its host, deletes it once it's empty${done ? ` (${done})` : ''}`);
check(!existsSync(roomFile('DLGA')) && !existsSync(`${roomFile('DLGA')}.bak`) && !rooms.has('DLGA'), 'its save is gone and it\'s not running');
check((await aboutGames('dg-bob', ['DLGA'])).gone[0] === 'DLGA', 'everyone\'s lists learn it was deleted');
const back = await enter('dg-bob', 'Bob', 'DLGA', { resume: true });
check(!welcomed(back) && back.got.some((m) => m.t === 'reject' && /deleted/.test(m.reason ?? '')) && !existsSync(roomFile('DLGA')), 'going back into it is refused, and doesn\'t open it again');
back.emit('close');

// 3. What they bought turns up in the next game each joins.
const ann2 = await enter('dg-ann', 'Ann', 'DLGB', { create: true });
const annNow = playerOf('DLGB', 'dg-ann');
check(annNow.bank >= 7_000 && ann2.got.some((m) => m.t === 'msg' && /^Test Town was deleted: .*refunded/.test(m.text ?? '')), `Ann's place is refunded into her bank ($${annNow.bank.toLocaleString('en-US')}), and she's told`);
const bob2 = await enter('dg-bob', 'Bob', 'DLGB');
const next = rooms.get('DLGB')!.room;
const box = next.items.stashes.save().find(([k]) => k.startsWith('character:dg-bob|deposit|'));
check(!!box && box[1].length === 1, 'Bob\'s bought thing is in his safe deposit box there');
const car = next.world.registry.find('dg-car');
check(!!car && !!car.stored && car.owner === 'player:character:dg-bob', 'and his car is in storage there');
check(bob2.got.filter((m) => m.t === 'msg' && /^Test Town was deleted/.test(m.text ?? '')).length === 2, 'he\'s told about both');
check(!existsSync(characterPath('handover', 'dg-ann', UNIVERSE.id)) && !existsSync(characterPath('handover', 'dg-bob', UNIVERSE.id)), 'each is handed over once');

// 4. A game from before hosts were kept: its first character is its host.
const cat = await enter('dg-cat', 'Cat', 'DLGC', { create: true });
await enter('dg-dan', 'Dan', 'DLGC');
rooms.get('DLGC')!.room.persist();
writeGameRecord('DLGC', {});
check(hostOf('DLGC') === 'dg-cat', 'an older game\'s host is the first character who played in it');
cat.emit('close');

console.log(failures ? `${failures} check(s) failed` : 'all delete-games checks passed');
process.exit(failures ? 1 : 0);
