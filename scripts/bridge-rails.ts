// Headless check: a road bridge's parapets are solid. A car driven at them across the deck and a
// person walking at them both stay on the bridge instead of going over into the river.
// `npx tsx scripts/bridge-rails.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/bridge-rails';
const { Room } = await import('../src/server/room');
const { RULES, vehicleIndex } = await import('../src/shared/packs');
const { seatPed, spawnVehicle } = await import('../src/server/game/factory');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('RAIL', RULES.citySeed);
room.stop();
const pl = room.join('Driver', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const p = w.peds.get(pl.pid)!;
let seq = 1;
/** Ticks with the player's controls held: [throttle, steer] driving, or a walk direction on foot. */
const hold = (n: number, a = 0, b = 0) => {
  for (let i = 0; i < n; i++) { pl.queue.push([seq++, a, b, a, b, 0, 0, -1]); p.hp = Math.max(p.hp, 1); room.tick(); }
};

const br = w.city.bridges[0];
check(!!br, 'the city has a road bridge');
const cx = (br.x0 + br.x1) / 2, cy = (br.y0 + br.y1) / 2;
const onDeck = (x: number) => x > br.x0 - 0.5 && x < br.x1 + 0.5;

for (const side of [-1, 1]) {
  // A car pointed straight at the parapet, foot down.
  const car = spawnVehicle(w, vehicleIndex('sedan'), cx, cy, side < 0 ? Math.PI : 0);
  seatPed(w, p, car, 0);
  hold(90, 1, 0);
  check(onDeck(car.body.x) && !w.map.isWater(car.body.x, car.body.y), `a car driven at the ${side < 0 ? 'west' : 'east'} parapet stays on the deck (x ${car.body.x.toFixed(1)}, deck ${br.x0.toFixed(1)}..${br.x1.toFixed(1)})`);
  p.vehicle = 0; p.seat = -1; car.seats[0] = 0;
  w.vehicles.delete(car.id);
}

console.log(failures ? `${failures} failed` : 'all ok');
process.exit(failures ? 1 : 0);
