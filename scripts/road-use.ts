// Headless check of how much use each street gets (server systems/roadUse.ts, shared/sim/snow.ts
// USE_*): main roads start busy and alleys are alleys; then the traffic that actually drives a
// street decides. A street a player watches cars drive becomes busy, an ordinary street around
// them that nobody drives goes quiet, and a street no one's near keeps its class. The changes go
// out with the snow and the client's copy matches. `npx tsx scripts/road-use.ts`
import { rmSync } from 'node:fs';
process.env.GRIDLOCK_DATA = 'data-smoke/road-use';
rmSync('data-smoke/road-use', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES, vehicleIndex, pedIndex } = await import('../src/shared/packs');
const { RoadSnow, USE_ALLEY, USE_BUSY, USE_ORDINARY, USE_QUIET } = await import('../src/shared/sim/snow');
const { snowWire, tickRoadSnow } = await import('../src/server/game/systems/roadSnow');
const { classUse } = await import('../src/server/game/systems/roadUse');
const { seatPed, spawnPed, spawnVehicle } = await import('../src/server/game/factory');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('ROADUSE', RULES.citySeed);
room.stop();
const pl = room.join('Watcher', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
// Only the car put here drives: the room's own traffic is cleared away.
for (const v of [...w.vehicles.values()]) w.vehicles.delete(v.id);
const segs = w.city.segs, me = w.peds.get(pl.pid)!;
const len = (g: (typeof segs)[number]) => Math.abs(g.x1 - g.x0) + Math.abs(g.y1 - g.y0);
const cls = (g: (typeof segs)[number]) => classUse(g, w.map);
// A plain street to watch, another near it, and one far off.
const street = segs.find((g) => cls(g) === USE_ORDINARY && !g.bridge && len(g) > 60)!;
const mx = (street.x0 + street.x1) / 2, my = (street.y0 + street.y1) / 2;
const near = segs.find((g) => g !== street && cls(g) === USE_ORDINARY && Math.hypot((g.x0 + g.x1) / 2 - mx, (g.y0 + g.y1) / 2 - my) < 100)!;
const far = segs.find((g) => cls(g) === USE_ORDINARY && Math.hypot((g.x0 + g.x1) / 2 - mx, (g.y0 + g.y1) / 2 - my) > 800)!;
Object.assign(me.body, { x: mx, y: my });

const client = new RoadSnow(segs.length);
const tick = () => { w.time += 1; tickRoadSnow(w); const sn = snowWire(w, pl); if (sn) client.read(sn); };
tick();
check(segs.every((g, i) => client.use[i] === cls(g)) && segs.some((g, i) => g.lanes > 1 && client.use[i] === USE_BUSY) && segs.some((g, i) => g.alley && client.use[i] === USE_ALLEY),
  'to start with each street is its class: main roads busy, alleys alleys');
const homes = segs.filter((g) => !g.alley && !g.trail && g.lanes <= 1 && cls(g) === USE_QUIET).length;
check(homes > 20, `residential streets start quiet (${homes} of them)`);

// A car driving up and down the watched street for five minutes.
const car = spawnVehicle(w, vehicleIndex('sedan'), mx, my, street.axis === 'h' ? 0 : Math.PI / 2);
seatPed(w, spawnPed(w, pedIndex('civilian'), mx, my), car, 0);
for (let t = 0; t < 300; t++) {
  const k = (t % 20) / 20, x = street.x0 + (street.x1 - street.x0) * k, y = street.y0 + (street.y1 - street.y0) * k;
  Object.assign(car.body, { x, y, vx: street.axis === 'h' ? 10 : 0, vy: street.axis === 'v' ? 10 : 0 });
  tick();
}
const use = (g: (typeof segs)[number]) => client.use[g.id];
check(use(street) === USE_BUSY, `a street the traffic drives becomes busy (use ${use(street)})`);
check(use(near) === USE_QUIET, `an ordinary street around them that nobody drives goes quiet (use ${use(near)})`);
check(use(far) === USE_ORDINARY, `a street nobody's near keeps its class (use ${use(far)})`);
check(segs.every((g, i) => !g.alley || client.use[i] === USE_ALLEY), 'alleys stay alleys');
check(client.use.every((v, i) => v === w.snow.field.use[i]), "the client's street uses match the server's");

console.log(failures ? `${failures} road-use check(s) FAILED` : 'all road-use checks passed');
process.exit(failures ? 1 : 0);
