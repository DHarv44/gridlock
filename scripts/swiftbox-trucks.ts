// Headless check: Swiftbox trucks run in the industrial zone's traffic, a courier at the wheel (the
// firm's truck, not a resident's car), and the doors trick works on any of them: four bullets in the
// back and they swing open, the parcels tumbling out as it drives on, one picked up off the road.
// `npx tsx scripts/swiftbox-trucks.ts`
import { rmSync } from 'node:fs';
rmSync('data-smoke/swifttrucks', { recursive: true, force: true });
process.env.GRIDLOCK_DATA = 'data-smoke/swifttrucks';
const { Room } = await import('../src/server/room');
const { itemIndex, RULES, vehicleIndex, zoneIndex } = await import('../src/shared/packs');
const { damageVehicle } = await import('../src/server/game/combat/damage');
const { itemsWhere } = await import('../src/server/game/items/gear');
type Vehicle = import('../src/server/game/entities').Vehicle;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('SWTK', RULES.citySeed);
room.stop();
const pl = room.join('Driver', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, me = w.peds.get(pl.pid)!;
const tick = (n = 1) => { for (let i = 0; i < n; i++) room.tick(); };
const truckType = vehicleIndex('swiftbox_truck'), industrial = zoneIndex('industrial');

// Around the industrial roads, a spot at a time, until a Swiftbox truck turns up in traffic.
const roads = w.city.segs.map((s) => ({ x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2 })).filter((p) => w.map.zoneAt(p.x, p.y) === industrial);
let truck: Vehicle | undefined;
for (let k = 0; k < roads.length && !truck; k += Math.max(1, Math.floor(roads.length / 12))) {
  Object.assign(me.body, { ...roads[k], vx: 0, vy: 0 });
  tick(30 * 20);
  truck = [...w.vehicles.values()].find((v) => v.type === truckType && v.seats[0] && !v.wrecked);
}
check(!!truck, 'a Swiftbox truck in the industrial traffic');
if (!truck) { console.log(`${failures} failed`); process.exit(1); }
const driver = w.peds.get(truck.seats[0])!;
check(driver.spec.id === 'courier' && !driver.resident && !w.registry.get(truck)?.owner?.startsWith('house:'), `a courier driving the firm's truck (${driver.spec.id})`);

// Four in its back doors, from behind.
const behind = () => ({ x: truck!.body.x - Math.cos(truck!.body.angle) * 12, y: truck!.body.y - Math.sin(truck!.body.angle) * 12 });
for (let k = 0; k < 4; k++) damageVehicle(w, truck, 13, me.id, behind(), true);
check(!!truck.doorsOpen, 'four in the back doors: open');
// (Stopped at lights or in a jam nothing falls: a while, following it so it stays in the world.)
for (let k = 0; k < 30 * 40 && truck.cargoLeft; k++) { if (k % 30 === 0) Object.assign(me.body, behind()); tick(); }
const lying = (truck.spilled ?? []).map((id) => w.pickups.get(id)).filter((p) => !!p);
check(lying.length >= 4 && truck.seats[0] === driver.id, `${lying.length} parcels out on the road, the courier driving on`);
Object.assign(me.body, { x: lying[0]!.x, y: lying[0]!.y, vx: 0, vy: 0 }); tick(3);
check(itemsWhere(pl.gear, (t) => t.i === itemIndex('parcel')).length > 0, 'a Swiftbox parcel picked up');

console.log(failures ? `${failures} failed` : 'all ok');
process.exit(failures ? 1 : 0);
