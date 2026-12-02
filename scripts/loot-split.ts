// Headless check that cash picked up in a vehicle is split between the players riding in it
// (economy.ts shareCash): odd dollars to whoever picked it up, players elsewhere get nothing, and
// on foot (or alone in a car) the finder keeps it all. `npx tsx scripts/loot-split.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/loot-split';
const { Room } = await import('../src/server/room');
const { vehicleIndex } = await import('../src/shared/packs');
const { seatPed, spawnVehicle } = await import('../src/server/game/factory');
const { Mode, PK } = await import('../src/shared/protocol');
type Player = import('../src/server/game/entities').Player;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('LOOT', 4242);
room.stop();
const join = (name: string) => { const pl = room.join(name, { send: () => {}, close: () => {} }); if (typeof pl === 'string') throw new Error(pl); return pl; };
const [ann, bo, cy] = [join('Ann'), join('Bo'), join('Cy')];
room.stop();
const w = room.world;
const ped = (pl: Player) => w.peds.get(pl.pid)!;

// Ann drives, Bo rides along; Cy is on foot a long way off.
const at = ped(ann).body;
const car = spawnVehicle(w, vehicleIndex('sedan'), at.x, at.y, 0);
seatPed(w, ped(ann), car, 0); ann.mode = Mode.Driver;
seatPed(w, ped(bo), car, 1); bo.mode = Mode.Passenger;
ped(cy).body.x = at.x + 300;
w.rebuildHashes();

let nextId = 9_000_000;
/** Drops `value` in cash at (x, y) and runs a tick; what each player's cash went up by. */
const drop = (value: number, x: number, y: number) => {
  const before = [ann, bo, cy].map((p) => p.cash);
  const id = nextId++;
  w.pickups.set(id, { id, kind: 'pickup', type: PK.cash, x, y, value, weapon: -1, life: 30 });
  car.body.vx = car.body.vy = 0;
  room.tick();
  return { gone: !w.pickups.has(id), got: [ann, bo, cy].map((p, i) => p.cash - before[i]) };
};

const a = drop(101, car.body.x, car.body.y);
check(a.gone, 'the car picks up the cash');
check(a.got[0] + a.got[1] === 101 && Math.abs(a.got[0] - a.got[1]) === 1 && a.got[2] === 0,
  `$101 split between the two in the car, the odd dollar to the finder, nothing for Cy on foot (${a.got.join(', ')})`);

// Bo gets out: Ann alone in the car keeps the lot.
ped(bo).vehicle = 0; car.seats[1] = 0; bo.mode = Mode.Foot;
ped(bo).body.x = at.x - 300;
w.rebuildHashes();
const b = drop(60, car.body.x, car.body.y);
check(b.got[0] === 60 && b.got[1] === 0, `alone in the car, the driver keeps all $60 (${b.got.join(', ')})`);

// On foot: the finder keeps it.
const c = drop(40, ped(cy).body.x, ped(cy).body.y);
check(c.got[2] === 40 && c.got[0] === 0 && c.got[1] === 0, `on foot, Cy keeps all $40 (${c.got.join(', ')})`);

console.log(failures ? `${failures} check(s) failed` : 'all loot split checks passed');
process.exit(failures ? 1 : 0);
