// Headless checks of the glue works (verb `knacker`, world/knacker.ts, systems/knacker.ts): it stands
// on a farmland plot out east, its pasture has horses in it, its clerk, renderers and foreman
// are trade posts filled from the census; at the gate it won't buy its own pasture's horses back,
// pays more for someone else's horse than for yours, and a horse you sell is gone from your garage.
// `npx tsx scripts/glue-works.ts`
import { rmSync } from 'node:fs';
process.env.GRIDLOCK_DATA = 'data-smoke/glue-works';
rmSync('data-smoke/glue-works', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES, SERVICES, vehicleIndex, zoneIndex } = await import('../src/shared/packs');
const { spawnVehicle, seatPed } = await import('../src/server/game/factory');
const { firstPen } = await import('../src/server/game/systems/graze');
const { knackerFit } = await import('../src/shared/world/knacker');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('GLUEWORKS', RULES.citySeed);
room.stop();
const pl = room.join('Seller', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const tick = (n: number) => { for (let i = 0; i < n; i++) { me.hp = Math.max(me.hp, 1); room.tick(); } };

const g = (w.city.grounds ?? []).find((x) => x.kind === 'works');
if (!g) { check(false, 'the city has a glue works'); process.exit(1); }
const place = w.city.services[g.place];
console.log(`${place.name} at ${place.x.toFixed(0)}, ${place.y.toFixed(0)}`);

// Out in the farmland east of town, on a plot big enough for it, well clear of the zoo (its `apart`),
// so the two never read as one.
const lot = w.city.lots[place.lot];
check(lot.zone === zoneIndex('farmland') && knackerFit(lot), `it stands on a farmland plot big enough for it (zone ${lot.zone})`);
const zoo = w.city.services.find((s) => SERVICES[s.spec].verb === 'zoo');
const gap = SERVICES[place.spec].apart?.gap ?? 0;
check(!zoo || Math.hypot(place.x - zoo.x, place.y - zoo.y) >= gap, `it's well clear of the zoo (${zoo ? Math.hypot(place.x - zoo.x, place.y - zoo.y).toFixed(0) : '-'} m)`);

// Staff posts.
const posts = [...w.services!.posts.values()].filter((p) => p.lot === place.lot && p.profession);
const titles = posts.map((p) => p.title).sort();
check(posts.length === 4, `4 staff posts (${titles.join(', ')})`);
check(posts.every((p) => p.staff.some((r) => !!r)), 'each filled from the census');

// Its pasture is stocked once the grounds are walked into.
console.log(`tp: ${place.x.toFixed(1)} ${place.y.toFixed(1)}`);
me.body.x = place.x; me.body.y = place.y;
w.gameMinutes = 10 * 60;
tick(60);
const herd = [...w.vehicles.values()].filter((v) => v.spec.grazes && g.pens.includes(firstPen(v)!));
check(herd.length >= 3, `horses in its pasture (${herd.length})`);

const ride = (v: ReturnType<typeof spawnVehicle>) => {
  if (me.vehicle) { const old = w.vehicles.get(me.vehicle); if (old) old.seats[0] = 0; me.vehicle = 0; }
  v.body.x = place.x; v.body.y = place.y;
  seatPed(w, me, v, 0);
};

// One of theirs: refused.
if (herd[0]) {
  ride(herd[0]);
  const err = room.econ.buy(pl, 'knacker', '', place.id);
  check(err === 'That one\'s already ours.', `won't buy back its own (${err})`);
}

// Your own: paid, off your books.
const qh = vehicleIndex('quarter_horse');
const own = spawnVehicle(w, qh, place.x, place.y, 0);
own.owner = pl.id;
pl.garage.push(qh);
pl.mount = own.id;
const owned = pl.garage.filter((t) => t === qh).length;
ride(own);
let cash = pl.cash;
check(room.econ.buy(pl, 'knacker', '', place.id) === null, 'sold my own quarter horse');
const forOwn = pl.cash - cash;
check(forOwn > 0, `paid $${forOwn}`);
check(!w.vehicles.has(own.id) && pl.garage.filter((t) => t === qh).length === owned - 1 && pl.mount === undefined, 'it is gone from my garage');

// Someone else's: worth more.
const stolen = spawnVehicle(w, qh, place.x, place.y, 0);
ride(stolen);
cash = pl.cash;
check(room.econ.buy(pl, 'knacker', '', place.id) === null, 'sold a stolen quarter horse');
const forStolen = pl.cash - cash;
check(forStolen > forOwn, `a stolen one pays more ($${forStolen} vs $${forOwn})`);

// On foot: nothing to sell.
check(room.econ.buy(pl, 'knacker', '', place.id) !== null, 'nothing to sell on foot');

console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
