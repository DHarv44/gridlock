// Headless check of who's sent sitting in vehicles (server systems/occupants.ts, client net/entities.ts):
// a closed car's driver and passenger (anyone, a player too) go to players with their archetype and
// resident, so every client draws them in their seats (render/seated.ts); a rider on a saddle is
// sent as a ped instead; it's sent again only when who's in it changes, or on a full snapshot.
// `npx tsx scripts/seen-in-cars.ts` (any universe: `npx tsx scripts/universe.ts redrock seen-in-cars`)
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-seen-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { PEDS, RULES, VEHICLES } = await import('../src/shared/packs');
const { seatPed, spawnPed, spawnVehicle, unseatPed } = await import('../src/server/game/factory');
const { buildSnapshot } = await import('../src/server/game/systems/snapshot');
const { EntityStore } = await import('../src/client/net/entities');
const { EK, FULL_SNAP_EVERY } = await import('../src/shared/protocol');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('SEEN', RULES.citySeed);
room.stop();
const w = room.world;
const pl = room.join('Sam', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
const me = w.peds.get(pl.pid)!;

const type = VEHICLES.findIndex((s) => s.seats >= 2 && !s.saddles?.length && !s.trailer);
if (type < 0) { console.log('no vehicle with seats here: nothing to check'); process.exit(0); }
const arch = PEDS.findIndex((p) => !p.rover);
const car = spawnVehicle(w, type, me.body.x + 6, me.body.y, 0);
const driver = spawnPed(w, arch, car.body.x, car.body.y, 0, false);
const rider = spawnPed(w, arch, car.body.x, car.body.y, 0, false);
seatPed(w, driver, car, 0);
seatPed(w, rider, car, 1);
const bikeType = VEHICLES.findIndex((s) => !!s.saddles?.length);
const bike = bikeType >= 0 ? spawnVehicle(w, bikeType, me.body.x - 6, me.body.y, 0) : null;
const biker = bike ? spawnPed(w, arch, bike.body.x, bike.body.y, 0, false) : null;
if (bike && biker) seatPed(w, biker, bike, 0);
w.rebuildHashes();

const snap = () => { const s = buildSnapshot(w, pl); if (s.t !== 's') throw new Error('not a snapshot'); return s; };
const rowOf = (s: ReturnType<typeof snap>, vid: number) => s.oc?.find((r) => r[0] === vid);

console.log(`a ${VEHICLES[type].id}${bike ? ` and a ${VEHICLES[bikeType].id}` : ''}`);
const first = snap();
const row = rowOf(first, car.id);
check(!!row && row[1] === driver.id && row[2] === driver.arch && row[4] === rider.id,
  `its driver and passenger are sent in their seats (${row?.join(',')})`);
check(!!row && row[3] === (driver.resident?.id ?? 0), 'with who they are (their resident, for their look)');
check(!first.e.some((r) => r[1] === EK.Ped && (r[0] === driver.id || r[0] === rider.id)), 'not as peds of their own');
if (bike && biker) {
  check((rowOf(first, bike.id)?.length ?? 1) === 1, 'a rider on a saddle isn\'t in the bike\'s seats list');
  check(first.e.some((r) => r[0] === biker.id && r[1] === EK.Ped && r[8] === bike.id), 'they\'re sent as a ped on it');
}
// Nothing new: not sent again (unless it's a full snapshot).
let next = snap();
check(!rowOf(next, car.id), 'unchanged, not sent again');
// The passenger gets out: the car's sent again with just its driver.
unseatPed(w, rider, false);
next = snap();
const after = rowOf(next, car.id);
check(!!after && after.length === 4 && after[1] === driver.id, `someone gets out: sent again, the driver alone (${after?.join(',')})`);
// A player in the car is in its list too (their own client draws them, and everyone else's).
seatPed(w, me, car, 1);
next = snap();
check(rowOf(next, car.id)?.[4] === me.id, 'a player sat in it is sent in their seat');
// The client keeps it on the vehicle till it changes, and drops it when it empties.
const store = new EntityStore();
const vrow = next.e.find((r) => r[0] === car.id) ?? first.e.find((r) => r[0] === car.id)!;
store.ingest(1, [vrow], [], [], next.oc ?? []);
check(store.all.get(car.id)?.occ?.[3] === me.id, 'the client holds who\'s in it');
store.ingest(2, [], [car.id], [], []);
check(store.all.get(car.id)?.occ?.[0] === driver.id, 'and keeps it while nothing changes');
store.ingest(3, [], [car.id], [], [[car.id]]);
check(!store.all.get(car.id)?.occ, 'emptied, it holds no one');
// A full snapshot sends everyone again.
while (pl.snapCount % FULL_SNAP_EVERY !== 0) snap();
check(!!rowOf(snap(), car.id), 'a full snapshot sends it again');

console.log(failures ? `${failures} check(s) failed` : 'all seen-in-cars checks passed');
process.exit(failures ? 1 : 0);
