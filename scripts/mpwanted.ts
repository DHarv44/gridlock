// Headless check of the wanted level between players (server/game/systems/wanted.ts): riding in
// the same vehicle makes you accomplices (a crime by any of you puts the heat on all of you, and
// being seen riding with a wanted player makes you as wanted as them); anyone not in the vehicle
// keeps their own. `npx tsx scripts/mpwanted.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/mpwanted';
const { Room } = await import('../src/server/room');
const { RULES, pedIndex, vehicleIndex } = await import('../src/shared/packs');
const { seatPed, spawnPed, spawnVehicle, unseatPed } = await import('../src/server/game/factory');
const { addHeat, clearHeat, crime, updateWanted } = await import('../src/server/game/systems/wanted');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('MPWT', RULES.citySeed);
room.stop();
const join = (name: string) => { const r = room.join(name, { send: () => {}, close: () => {} }); if (typeof r === 'string') throw new Error(r); return r; };
const [a, b, c] = [join('Alex'), join('Bea'), join('Cal')];
room.stop();
const w = room.world;
const ped = (pl: typeof a) => w.peds.get(pl.pid)!;

// An open junction with a patrolman watching it; a car there; Cal on foot beside it.
const node = w.city.nodes[Math.floor(w.city.nodes.length / 2)];
const { x, y } = node;
const cop = spawnPed(w, pedIndex('cop'), x + 6, y, 0);
cop.ai = null; // just a pair of eyes
const car = spawnVehicle(w, vehicleIndex('sedan'), x, y, 0);
for (const p of [ped(a), ped(b), ped(c)]) { p.body.x = x; p.body.y = y + 2; }
seatPed(w, ped(a), car, 0);
seatPed(w, ped(b), car, 1);
ped(c).body.x = x - 3; ped(c).body.y = y + 3;
w.rebuildHashes();
const reset = () => { for (const pl of [a, b, c]) { clearHeat(pl); pl.seenT = 0; } };

// 1. The driver commits a crime in sight of the law: both riders are wanted, the bystander isn't.
reset();
crime(w, ped(a), 'carjack', x, y);
check(a.heat > 0, `the driver who did it gets the heat (${a.heat.toFixed(0)})`);
check(b.heat === a.heat, `the passenger riding with them gets the same heat (${b.heat.toFixed(0)} = ${a.heat.toFixed(0)})`);
check(c.heat === 0, 'a player on foot beside the car gets none');

// 2. The passenger shoots from the car: the driver's an accomplice too.
reset();
crime(w, ped(b), 'assault', x, y);
check(b.heat > 0 && a.heat === b.heat, 'a crime by the passenger puts the same heat on the driver');
check(c.heat === 0, 'and still none on the bystander');

// 3. Out of the car, you're on your own: the driver's next crime is theirs alone.
reset();
unseatPed(w, ped(b), true);
w.rebuildHashes();
crime(w, ped(a), 'carjack', x, y);
check(a.heat > 0 && b.heat === 0, 'once the passenger has got out, the driver\'s crime is theirs alone');

// 4. A getaway: Alex is wanted, Bea gets in, the police see them together: Bea's as wanted.
reset();
addHeat(a, 200);
seatPed(w, ped(b), car, 1);
w.rebuildHashes();
for (let k = 0; k < 4; k++) updateWanted(w, 0.25);
check(b.wanted === a.wanted && b.wanted > 0, `seen riding with a wanted player, the passenger's as wanted (${b.wanted} = ${a.wanted})`);
check(c.heat === 0, 'the bystander on foot is never touched');

// 5. Unseen, nothing passes on: the patrolman's gone and a clean player gets in.
reset();
w.peds.delete(cop.id);
unseatPed(w, ped(b), true);
addHeat(a, 200);
seatPed(w, ped(b), car, 1);
w.rebuildHashes();
for (let k = 0; k < 4; k++) updateWanted(w, 0.25);
check(b.heat === 0, 'riding with a wanted player where no police can see: still clean');

console.log(failures ? `${failures} check(s) failed` : 'all multiplayer wanted checks passed');
process.exit(failures ? 1 : 0);
