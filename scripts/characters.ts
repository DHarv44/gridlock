// Headless check of characters: they come from the player's browser, the server cleans them up,
// plays them, records felonies, and sends progress back in `save` messages.
// `npx tsx scripts/characters.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/characters';
const { sanitizeCharacter } = await import('../src/server/characters');
const { Room } = await import('../src/server/room');
const { crime } = await import('../src/server/game/systems/wanted');
const { VEHICLES } = await import('../src/shared/packs');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

// What a browser might send, including junk the server must not trust.
const sent = {
  id: 'abc123', universe: 'bayhaven', name: 'Rook', look: { top: 2, hat: 99 }, created: 1, lastPlayed: 1,
  cash: 4200.7, garage: [3, 9999, -1, 'x'], felonies: { murder: 2, notACrime: 5 }, deaths: 1, respect: { v22: 250, nope: 3 },
};
const c = sanitizeCharacter(sent)!;
check(!!c, 'a character from the browser is accepted');
check(c.cash === 4201 && c.garage.length === 1 && c.garage[0] === 3, 'cash rounded, unknown cars dropped');
// A save from before stats: its "felonies" were every crime done, so they become stats; the record starts clean.
check(c.crimes?.murder === 2 && !('notACrime' in (c.crimes ?? {})) && !Object.keys(c.felonies).length, 'old saves: crimes become stats (only real ones), record clean');
const kept = sanitizeCharacter({ ...sent, felonies: { murder: 1 }, crimes: { murder: 3, notACrime: 2 } })!;
check(kept.felonies.murder === 1 && kept.crimes?.murder === 3 && !('notACrime' in (kept.crimes ?? {})), 'record and stats kept apart');
check(c.respect.v22 === 100 && !('nope' in c.respect), 'respect clamped, unknown gangs dropped');
check(c.look.hat === 0 && c.look.top === 2, 'look indices kept in range');
check(sanitizeCharacter({ id: 'x', name: '' }) === null && sanitizeCharacter('junk') === null, 'nonsense is refused');
check(sanitizeCharacter({ ...sent, universe: 'dustwater' }) === null && sanitizeCharacter({ ...sent, universe: undefined }) === null, "another universe's character (or one with none) isn't let in");
void VEHICLES;

// Play it: progress comes back to the browser.
const msgs: { t: string; id?: string; p?: { cash: number; garage: number[]; felonies: Record<string, number>; crimes?: Record<string, number> } }[] = [];
const room = new Room('CHRA', 101);
room.stop();
const pl = room.join('ignored', { send: (d) => msgs.push(JSON.parse(d)), close: () => {} }, c);
if (typeof pl === 'string') throw new Error(pl);
room.stop();
check(pl.name === 'Rook' && pl.cash === 4201 && pl.look?.top === 2, 'joins as the character with its money and look');
pl.cash = 7777; pl.garage.push(5);
const me = room.world.peds.get(pl.pid)!;
crime(room.world, me, 'vehicleTheft', 0, 0);
crime(room.world, me, 'trespass', 0, 0);
crime(room.world, me, 'trespass', 0, 0);
crime(room.world, me, 'gunfire', 0, 0);
for (let i = 0; i < 30 * 5; i++) room.tick();
const save = [...msgs].reverse().find((m) => m.t === 'save');
check(!!save && save.id === 'abc123', 'the server sends saves for the character');
check(!!save && save.p!.cash === 7777 && save.p!.garage.includes(5), 'saves carry the latest cash and cars');
check(!!save && save.p!.crimes?.vehicleTheft === 1 && save.p!.crimes?.trespass === 1 && !save.p!.crimes?.gunfire, 'crimes counted by type in stats (cooldowns hold, gunfire is not one)');
check(!!save && !Object.keys(save.p!.felonies).length, 'not busted: nothing on the record');
// Busted: what was done since goes on the record.
const { chargePending } = await import('../src/server/game/systems/wanted');
chargePending(pl);
check(pl.felonies.vehicleTheft === 1 && pl.felonies.trespass === 1 && !Object.keys(pl.pending).length, 'busted: the crimes go on the record');
// Get in a car and drive a little: the save says where, and in what.
const { spawnVehicle, seatPed } = await import('../src/server/game/factory');
const car = spawnVehicle(room.world, 2, me.body.x + 3, me.body.y, 0.5, 7);
seatPed(room.world, me, car, 0);
for (let i = 0; i < 30 * 5; i++) room.tick();
const parked = [...msgs].reverse().find((m) => m.t === 'save') as unknown as { p: { last?: { room: string; x: number; y: number; vehicle?: { type: number; color: number } } } };
const last = parked.p.last;
check(!!last && last.room === 'CHRA' && last.vehicle?.type === 2 && last.vehicle?.color === 7, 'saves remember the room, spot and the car you were in');
const before = msgs.filter((m) => m.t === 'save').length;
room.leave(pl);
check(msgs.filter((m) => m.t === 'save').length > before, 'a final save goes out on leaving');

// Back into the same room with that save: at that spot, in that car (it's registered to the room's
// city, server resume.ts, so it waited there).
const back = room.join('ignored', { send: () => {}, close: () => {} }, sanitizeCharacter({ ...sent, last })!);
if (typeof back === 'string') throw new Error(back);
room.stop();
const ped2 = room.world.peds.get(back.pid)!;
const car2 = ped2.vehicle ? room.world.vehicles.get(ped2.vehicle) : undefined;
check(!!car2 && car2.id === car.id && car2.color === 7 && Math.hypot(car2.body.x - last!.x, car2.body.y - last!.y) < 4, 'joining puts you back there, in that car');
room.leave(back);
// Another room: the same spot, on foot (that car is in the other game).
const room2 = new Room('CHRB', 101);
room2.stop();
const other = room2.join('ignored', { send: () => {}, close: () => {} }, sanitizeCharacter({ ...sent, last })!);
if (typeof other === 'string') throw new Error(other);
room2.stop();
const ped3 = room2.world.peds.get(other.pid)!;
check(!ped3.vehicle && Math.hypot(ped3.body.x - last!.x, ped3.body.y - last!.y) < 4, 'in another room: back at that spot, on foot');
check(sanitizeCharacter({ ...sent, last: { room: 'nope', x: 1, y: 1, angle: 0 } })!.last === undefined, 'a bad saved spot is ignored');

console.log(failures ? `${failures} check(s) failed` : 'all character checks passed');
process.exit(failures ? 1 : 0);
