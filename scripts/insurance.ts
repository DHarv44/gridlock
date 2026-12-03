// Headless check of keeping what you bought (GTA Online style): every car you own is insured, so a
// destroyed one always has a claim that brings it back (the excess yours, or the bill another
// player's if they wrecked it); a car brought to you comes out of your garage repaired.
// `npx tsx scripts/insurance.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/insurance';
const { Room } = await import('../src/server/room');
const { RULES, VEHICLES } = await import('../src/shared/packs');
const { ensureOwned } = await import('../src/server/game/systems/carDelivery');
const { coverOp, tickInsurance } = await import('../src/server/game/systems/insurance');
const { placeCar } = await import('../src/server/game/systems/valet');
const { wreckVehicle } = await import('../src/server/game/combat/damage');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('INSR', RULES.citySeed);
room.stop();
const a = room.join('Owner', { send: () => {}, close: () => {} });
const b = room.join('Rival', { send: () => {}, close: () => {} });
if (typeof a === 'string' || typeof b === 'string') throw new Error('join failed');
room.stop();
const w = room.world, me = w.peds.get(a.pid)!;
const vi = VEHICLES.findIndex((s) => s.movement === 'wheels' && !s.trailer && s.price > 0);
a.garage = [vi]; a.cover = { insured: [], claims: [] }; // never bought cover
ensureOwned(w, a);
const reg = () => [...w.registry.owned('player:' + a.ownerKey) ?? []].find((r) => !w.registry.liveVehicle(r.vin)?.wrecked)!;

// Called: it comes out of the garage repaired.
let r = reg();
let car = placeCar(w, a, r, { x: me.body.x + 6, y: me.body.y, angle: 0 });
car.hp = car.spec.hp * 0.2; car.dents = [50, 50, 50, 50]; car.parts.tyres = [0, 1, 1, 1];
r.hp = car.hp;
car = placeCar(w, a, r, { x: me.body.x + 6, y: me.body.y, angle: 0 });
check(car.hp === car.spec.hp && car.dents.every((d) => d === 0) && car.parts.tyres.every((t) => t === 1), 'a car brought to you comes out repaired');

// Destroyed by yourself, never insured by hand: still a claim, with the excess to pay.
a.cash = 100_000;
car.hp = 0; wreckVehicle(w, car);
check(!a.garage.includes(vi), 'a destroyed car is out of the garage');
check(a.cover.claims.length === 1 && a.cover.claims[0][0] === vi && a.cover.claims[0][1] > 0, `but every car is insured: a claim, excess $${a.cover.claims[0]?.[1]}`);
const cash0 = a.cash, fee = a.cover.claims[0][1];
coverOp(w, a, 'claim', 0);
check(a.cash === cash0 - fee, `claiming pays the excess ($${fee})`);
a.cover.claims[0][2] = 1; // the wait's over
tickInsurance(w);
check(a.garage.includes(vi) && !a.cover.claims.length, 'the replacement is back in the garage to call');

// Destroyed by another player: they're billed, the owner's claim costs nothing.
r = reg();
car = placeCar(w, a, r, { x: me.body.x + 6, y: me.body.y, angle: 0 });
car.stolenBy = b.id; b.cash = 100_000;
car.hp = 0; wreckVehicle(w, car);
check(b.cash < 100_000, `the player who wrecked it pays ($${100_000 - b.cash})`);
check(a.cover.claims.length === 1 && a.cover.claims[0][1] === 0, 'and the owner\'s claim is free');
check(coverOp(w, a, 'buy', vi).includes('insured'), 'there\'s no cover to buy: it\'s all insured');

console.log(failures ? `${failures} check(s) failed` : 'all insurance checks passed');
process.exit(failures ? 1 : 0);
