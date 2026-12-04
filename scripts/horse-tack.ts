// Headless checks of horse tack and the feed & tack store (packs TACK / HORSE_GOODS, server
// systems/tack.ts + tackStore.ts): a ranch horse comes in a bridle; a bare horse is led, not ridden;
// a halter holds it to a canter; saddles set its pace and wind; the store fits what you buy onto the
// horse you've brought and swaps it with your tack room; tack stays with a horse in storage and on
// a stolen one; feed, treats and the grooming kit; the store stands out by a ranch, its saddler at
// the counter.  `npx tsx scripts/horse-tack.ts`
import { rmSync } from 'node:fs';
process.env.GRIDLOCK_DATA = 'data-smoke/horse-tack';
rmSync('data-smoke/horse-tack', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES, SERVICES, TACK } = await import('../src/shared/packs');
const { cheat } = await import('../src/server/game/systems/cheats');
const { BAREBACK, howItRides, tackCode, tackShown, SHOD } = await import('../src/shared/tack');
const { leadInstead, reinByTack, rides, nerveOf, mendsOf } = await import('../src/server/game/systems/tack');
const { removeVehicle, seatPed } = await import('../src/server/game/factory');
const { shownName } = await import('../src/server/game/professions');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

check(TACK.length > 0, `Bayhaven has tack (${TACK.length} pieces)`);
const room = new Room('HORSETACK', RULES.citySeed);
room.stop();
const pl = room.join('Rider', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const tick = (n: number) => { for (let i = 0; i < n; i++) { me.hp = Math.max(me.hp, 1); room.tick(); } };
const tp = (x: number, y: number) => cheat(w, pl, `tp ${x.toFixed(1)} ${y.toFixed(1)}`);
w.gameMinutes = 10 * 60;
pl.cash = 0; pl.bank = 100000;

// The store, out by a ranch, with its saddler.
const ranches = (w.city.grounds ?? []).filter((g) => g.kind === 'ranch').map((g) => w.city.services[g.place]);
const store = w.city.services.find((s) => SERVICES[s.spec].verb === 'saddlery');
if (!store || !ranches.length) { check(false, 'the city has a ranch and a feed & tack store'); process.exit(1); }
const near = Math.min(...ranches.map((r) => Math.hypot(r.x - store.x, r.y - store.y)));
check(near < 900, `${store.name} is out by a ranch (${near.toFixed(0)} m)`);
const clerks = room.census.residents.filter((r) => r.job?.role === 'clerk' && r.job.lot === store.lot);
check(clerks.length > 0 && clerks.every((r) => r.profession === 'saddler' && r.archetype === 'saddler'), `saddlers from the census work its counter (${clerks.length} shifts)`);
check(clerks.length > 0 && shownName(clerks[0].identity!.name, clerks[0]) === `${clerks[0].identity!.name} · Saddler`, `shown as "${clerks[0] && shownName(clerks[0].identity!.name, clerks[0])}"`);

// Buy a horse at the ranch: it comes in a plain bridle, no saddle.
const ranch = ranches[0];
tp(ranch.x, ranch.y);
check(room.econ.buy(pl, 'vehicle', 'quarter_horse', ranch.id) === null, 'bought a quarter horse');
const horse = w.vehicles.get(pl.garageCar)!;
check(horse.tack?.head?.id === 'bridle' && !horse.tack.saddle, 'it comes in a bridle and nothing else');
const bare = howItRides(horse.tack);
check(bare.reins === 'gallop' && bare.speed === BAREBACK.speed && bare.wind === BAREBACK.wind, 'ridden bareback: full reins, bareback pace and wind');

// A horse with nothing on its head is led, and follows at your shoulder. (The paddocks fill once
// someone's about.)
tick(30 * 3);
const paddock = [...w.vehicles.values()].filter((v) => v.spec.comesWhenCalled && !v.tack && !v.owner && !v.seats[0]);
console.log(`${paddock.length} horses in the paddocks`);
const [loose, other] = paddock;
check(!!loose, 'a bare horse in a paddock');
if (loose) {
  check(howItRides(loose.tack).reins === 'lead', 'nothing on its head: lead only');
  tp(loose.body.x + 10, loose.body.y);
  check(leadInstead(w, pl, loose) && loose.ledBy === pl.id && !me.vehicle, 'getting on leads it instead of riding');
  const d0 = Math.hypot(loose.body.x - me.body.x, loose.body.y - me.body.y);
  tick(30 * 6);
  const d1 = Math.hypot(loose.body.x - me.body.x, loose.body.y - me.body.y);
  check(d1 < d0 - 3, `it follows (${d0.toFixed(1)} -> ${d1.toFixed(1)} m)`);
  check(leadInstead(w, pl, loose) && !loose.ledBy, 'and you let it go');
}

// At the store: what you buy goes on the horse you've brought.
tp(store.x, store.y);
Object.assign(horse.body, { x: store.x + 3, y: store.y + 3 });
pl.mount = horse.id;
check(room.econ.buy(pl, 'tack', 'western_saddle:2', store.id) === null, 'bought a western saddle in Dark oil');
check(horse.tack?.saddle?.id === 'western_saddle' && horse.tack.saddle.colour === 2, 'it went straight on the horse');
reinByTack(horse);
check(horse.ctl.pace === 1 && rides(horse).wind < BAREBACK.wind && rides(horse).buck < BAREBACK.buck, 'a western saddle: full pace, easier wind, harder to be thrown');
check(tackShown(tackCode(horse.tack)).some((t) => t.spec.id === 'western_saddle' && t.hex === TACK[0].colours![2].hex), 'the snapshot code shows it in its colour');

check(room.econ.buy(pl, 'tack', 'halter:1', store.id) === null && horse.tack?.head?.id === 'halter', 'swapped the bridle for a halter');
check(pl.tackRoom?.some((f) => f.id === 'bridle') ?? false, 'the bridle went in the tack room');
horse.ctl.sprint = true; reinByTack(horse);
check(!horse.ctl.sprint, 'a halter holds it to a canter');
const bridleAt = pl.tackRoom!.findIndex((f) => f.id === 'bridle');
check(room.econ.buy(pl, 'fit', String(bridleAt), store.id) === null && horse.tack?.head?.id === 'bridle' && pl.tackRoom!.some((f) => f.id === 'halter'), 'fitted the bridle back on, the halter off');
check(room.econ.buy(pl, 'tack', 'racing_saddle:0', store.id) === null && rides(horse).speed > 1, 'a racing saddle is quicker flat out');
check(room.econ.buy(pl, 'unfit', 'saddle', store.id) === null && !horse.tack?.saddle && pl.tackRoom!.some((f) => f.id === 'racing_saddle'), 'took the saddle off into the tack room');
check(room.econ.buy(pl, 'tack', 'horseshoes:0', store.id) === null && (tackCode(horse.tack) & SHOD) !== 0 && rides(horse).lame < 1, 'shod: it goes lame later');

// Feed, treats and the grooming kit.
horse.hp = horse.spec.hp * 0.2;
check(room.econ.buy(pl, 'goods', 'feed', store.id) === null && horse.hp > horse.spec.hp * 0.7, 'a sack of feed puts it right');
check(room.econ.buy(pl, 'goods', 'treats', store.id) === null && nerveOf(w, horse) >= 0.95, 'a treat keeps its nerve');
check(room.econ.buy(pl, 'goods', 'grooming_kit', store.id) === null && !!pl.groomKit && mendsOf(w, horse) > 1, 'a grooming kit: it mends faster');
check(room.econ.buy(pl, 'goods', 'grooming_kit', store.id) !== null, 'and you only need one');

// Tack stays with it in storage.
const before = tackCode(horse.tack);
const reg = w.registry.get(horse)!;
removeVehicle(w, horse, true);
const back = w.registry.show(reg);
check(tackCode(back.tack) === before, 'a stored horse comes back in its tack');
// A player's horse saved before tack was gear comes back saddled and bridled; one stripped bare stays bare.
const old: typeof reg = { ...reg, vin: 'pre-tack-horse' }; delete old.tack;
const bareRec: typeof reg = { ...reg, vin: 'bare-horse', tack: {} };
w.registry.load([old, bareRec]);
const given = old.tack as typeof reg.tack;
check(given?.saddle?.id === 'western_saddle' && given?.head?.id === 'bridle', 'a horse from before tack keeps a western saddle and bridle');
check(Object.keys(bareRec.tack ?? { x: 1 }).length === 0, 'a horse you stripped bare stays bare');

// A stolen horse keeps its tack; take it off and it's yours.
if (other && w.vehicles.has(other.id)) {
  other.tack = { saddle: { id: 'english_saddle', colour: 4 }, head: { id: 'bridle', colour: 1 } };
  Object.assign(other.body, { x: store.x + 2, y: store.y });
  tp(store.x, store.y);
  seatPed(w, me, other, 0);
  check(rides(other).speed === TACK.find((t) => t.id === 'english_saddle')!.ride!.speed, 'riding off on someone else\'s horse, in its english saddle');
  const n = pl.tackRoom!.length;
  check(room.econ.buy(pl, 'unfit', 'saddle', store.id) === null && pl.tackRoom!.length === n + 1 && pl.tackRoom!.at(-1)!.id === 'english_saddle', 'its saddle off into your tack room');
} else check(false, 'another horse to steal');

console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
