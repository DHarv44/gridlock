// Headless check of the snowmobile (shared/sim/sled.ts, server systems/sledYards.ts). Through the
// shared physics on open ground: on snow it's fast and holds a turn better than a car can there; on
// bare pavement it bogs down to a crawl and its skis scrape it to a stop; a plowed street rides
// nearly like snow; across a plowed berm at speed it jumps (and lands, still going), slowly it
// doesn't; the client's copy of a body in the air flies the same. Its pack entry: two saddles, a
// first-person eye, astride, called by the phone's Cars app, sold at the dealer. In a room: the
// country's homes and farms keep theirs out while snow lies and put away without it; a rider and
// a passenger both sit on it; residents ride them only in snow. `npx tsx scripts/snowmobile.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-sled-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { PEDS, SERVICES, VEHICLES, vehicleIndex } = await import('../src/shared/packs');
const { copyBody, stepVehicle } = await import('../src/shared/sim/physics');
const { PACKED } = await import('../src/shared/sim/snow');
const { astride, callable, onSkis, parks } = await import('../src/shared/sim/kinds');
const { grinding } = await import('../src/shared/sim/sled');
import type { StaticWorld } from '../src/shared/world/collision';
import type { Body, Controls } from '../src/shared/sim/physics';
import type { VehicleSpec } from '../src/shared/packs/types';

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const DT = 1 / 30;
const open = { resolveObb: () => null, gradeAt: () => 0, cliff: () => null } as unknown as StaticWorld;
const ctl = (o: Partial<Controls> = {}): Controls => ({ mx: 0, my: 0, throttle: 0, steer: 0, handbrake: false, sprint: false, up: false, down: false, ...o } as Controls);
const moving = (speed: number): Body => ({ x: 0, y: 0, angle: 0, vx: speed, vy: 0, av: 0, alt: 0 });
const spec = (id: string): VehicleSpec => VEHICLES[vehicleIndex(id)];
const surface = (inches: number, packed = false) => Math.round(inches * 2) | (packed ? PACKED : 0);
const sled = spec('snowmobile'), sedan = spec('sedan');
const SNOW = surface(6), DEEP = surface(9), BARE = 0, PLOWED = surface(0.5, true);
const step = (b: Body, s: VehicleSpec, c: Controls, code: number) => stepVehicle(b, s, c, DT, open, true, undefined, undefined, code);

/** Its speed after `t` seconds flat out from a standstill. */
function speedAfter(s: VehicleSpec, code: number, t: number): number {
  const b = moving(0);
  for (let i = 0; i < t * 30; i++) step(b, s, ctl({ throttle: 1 }), code);
  return Math.hypot(b.vx, b.vy);
}
/** Its speed after coasting `t` seconds from `from` m/s, hands off. */
function coast(s: VehicleSpec, code: number, from: number, t: number): number {
  const b = moving(from);
  for (let i = 0; i < t * 30; i++) step(b, s, ctl(), code);
  return Math.hypot(b.vx, b.vy);
}
/** The worst slip angle (degrees) holding a full-lock turn at `speed` for a second and a half. */
function slipAt(s: VehicleSpec, code: number, speed: number): number {
  const b = moving(speed);
  let worst = 0;
  for (let i = 0; i < 45; i++) {
    const vf = b.vx * Math.cos(b.angle) + b.vy * Math.sin(b.angle);
    step(b, s, ctl({ throttle: Math.max(-1, Math.min(1, (speed - vf) * 0.8)), steer: 1 }), code);
    const sp = Math.hypot(b.vx, b.vy);
    if (sp < 2) continue;
    const lat = -b.vx * Math.sin(b.angle) + b.vy * Math.cos(b.angle);
    worst = Math.max(worst, Math.asin(Math.min(1, Math.abs(lat) / sp)) * 180 / Math.PI);
  }
  return worst;
}
/** How quickly it can turn around (rad/s at full lock) going `speed`. */
function turning(s: VehicleSpec, code: number, speed: number): number {
  const b = moving(speed);
  for (let i = 0; i < 30; i++) step(b, s, ctl({ throttle: 0.5, steer: 1 }), code);
  return Math.abs(b.av);
}

// 1. Snow is its element; bare ground bogs it down.
const top = { snow: speedAfter(sled, SNOW, 12), deep: speedAfter(sled, DEEP, 12), bare: speedAfter(sled, BARE, 12), plowed: speedAfter(sled, PLOWED, 12) };
console.log(`     flat out 12 s: ${top.snow.toFixed(1)} m/s on 6 in, ${top.deep.toFixed(1)} on 9 in, ${top.plowed.toFixed(1)} on a plowed street, ${top.bare.toFixed(1)} on bare pavement`);
check(top.snow > 25 && top.deep > 25, 'on snow it gets up to speed (over 25 m/s)');
check(top.bare < 10, 'on bare pavement or dry ground it bogs down to a crawl (under 10 m/s)');
check(top.plowed > top.bare * 2 && top.plowed > 20, 'a plowed street\'s packed layer rides nearly like snow');
check(speedAfter(sled, SNOW, 3) > speedAfter(sedan, SNOW, 3), 'in six inches of snow it pulls away from a car');
const scrape = coast(sled, BARE, 20, 3), glide = coast(sled, SNOW, 20, 3);
check(scrape < 6 && glide > 10, `running onto bare pavement at 20 m/s its skis scrape it nearly to a stop in 3 s (${scrape.toFixed(1)} m/s; on snow it glides on at ${glide.toFixed(1)})`);
check(grinding(BARE, 8) && !grinding(SNOW, 8) && !grinding(BARE, 0.5), 'its skis grind (the sound and sparks) only moving on bare ground');
// Grip: in snow it holds a turn a car slides out of, and it steers far better on snow than bare.
const sledSlip = slipAt(sled, SNOW, 16), carSlip = slipAt(sedan, SNOW, 16);
check(sledSlip < 8 && carSlip > sledSlip, `great grip on snow: a full-lock turn at 16 m/s slips ${sledSlip.toFixed(1)}° (a car: ${carSlip.toFixed(1)}°)`);
check(turning(sled, SNOW, 8) > turning(sled, BARE, 8) * 1.5, 'its skis steer on snow, hardly on pavement');

// 2. Jumps: across a plowed berm (the street's packed snow to the deep snow beside it) at speed.
function berm(speed: number): { peak: number; air: number; landed: boolean; after: number } {
  const b = moving(speed);
  let peak = 0, air = 0;
  for (let i = 0; i < 30 * 4; i++) {
    step(b, sled, ctl({ throttle: speed > 12 ? 1 : 0 }), b.x < 10 ? PLOWED : DEEP);
    peak = Math.max(peak, b.alt);
    if (b.alt > 0) air += DT;
  }
  return { peak, air, landed: b.alt === 0 && !b.vz, after: Math.hypot(b.vx, b.vy) };
}
const fast = berm(22), slow = berm(9);
check(fast.peak > 0.5 && fast.air > 0.3 && fast.air < 2 && fast.landed && fast.after > 15,
  `over a berm at 22 m/s it jumps (${fast.peak.toFixed(2)} m up, ${fast.air.toFixed(2)} s in the air) and lands still going (${fast.after.toFixed(1)} m/s)`);
check(slow.peak === 0, 'over it slowly, it rides over without leaving the ground');
{
  // The client's copy of a body in the air (copyBody, the snapshot's `sk`) flies the same.
  const b = moving(22);
  for (let i = 0; i < 60 && !(b.alt > 0.2); i++) step(b, sled, ctl({ throttle: 1 }), b.x < 10 ? PLOWED : DEEP);
  const c = copyBody({} as Body, b);
  for (let i = 0; i < 40; i++) { step(b, sled, ctl({ throttle: 1 }), DEEP); step(c, sled, ctl({ throttle: 1 }), DEEP); }
  check(b.alt === c.alt && b.x === c.x && b.vz === c.vz, 'a copy of it mid-jump lands where it does (prediction)');
}

// 3. Its pack entry.
const dealers = SERVICES.filter((s) => s.verb === 'dealer');
check(onSkis(sled) && astride(sled) && parks(sled) && callable(sled), 'on skis, ridden astride, parked like a road vehicle and called by the phone\'s Cars app');
check(sled.seats === 2 && sled.saddles?.length === 2 && !!sled.eye, 'a rider\'s and a passenger\'s saddle, and the rider\'s eye for first person');
check(dealers.some((d) => d.stock?.includes('snowmobile')) && sled.price > 0, `for sale at ${dealers.find((d) => d.stock?.includes('snowmobile'))?.name ?? 'no dealer'} ($${sled.price})`);

// 4. In a room: kept out in the yards while snow lies, put away without; seats; riders.
const { Room } = await import('../src/server/room');
const { tickSledYards, sledRider } = await import('../src/server/game/systems/sledYards');
const { removeVehicle, seatPed, spawnPed, spawnVehicle } = await import('../src/server/game/factory');
const room = new Room('SLED', 1337), w = room.world;
const yards = () => [...w.registry.registrations()].filter((r) => r.yard === 'yard');
const tick = () => { w.time += 6; tickSledYards(w, room.census); };
w.snow.ground = 0; tick();
const kept = yards(), farms = kept.filter((r) => r.owner.startsWith('farm:')), homes = kept.filter((r) => r.owner.startsWith('home:'));
check(farms.length > 3 && homes.length > 3, `kept at farms (${farms.length}) and country homes (${homes.length})`);
check(kept.every((r) => r.stored), 'with no snow on the ground, every one is put away');
check(kept.every((r) => w.city.lots[Number(r.owner.split(':')[1])].zone !== undefined && !w.map.onRoad(r.at.x, r.at.y)), 'each one off the road, in its own yard');
const own = (n: number) => w.registry.owned('house:' + n)?.size ?? 0;
check(room.census.households.every((h) => ![...(w.registry.owned('house:' + h.id) ?? [])].some((r) => onSkis(VEHICLES[vehicleIndex(r.model)]))) && own(0) === 0,
  'none counts as a household\'s car (the commute)');
w.snow.ground = 12; tick();
check(yards().every((r) => !r.stored), 'three inches of snow down and they\'re all out');
w.snow.ground = 3; tick();
check(yards().every((r) => !r.stored), '...and stay out while it melts');
w.snow.ground = 0; tick();
check(yards().every((r) => r.stored), 'gone with the snow, they\'re put away again');
const again = yards().length; tick();
check(yards().length === again, 'the next look adds none (each yard keeps one)');

// Seats: a rider and a passenger on one.
const type = vehicleIndex('snowmobile'), at = w.city.lots.find((l) => l.building)!.rect;
const v = spawnVehicle(w, type, at.x0 - 30, at.y0 - 30, 0);
const civ = PEDS.findIndex((p) => p.behaviour === 'civilian');
const a = spawnPed(w, civ, v.body.x, v.body.y), b = spawnPed(w, civ, v.body.x, v.body.y);
seatPed(w, a, v, 0); seatPed(w, b, v, 1);
check(v.seats[0] === a.id && v.seats[1] === b.id && a.vehicle === v.id && b.vehicle === v.id && a.seat === 0 && b.seat === 1, 'a rider and a passenger both sit on it');

// Riders: residents out on one only while there's snow.
const pool = room['pop'].residents;
const riders = () => [...w.vehicles.values()].filter((x) => x.spec.id === 'snowmobile' && x.seats[0] && x !== v).length;
const lane = { x: v.body.x + 40, y: v.body.y, angle: 0 };
w.snow.ground = 0; tick(); sledRider(w, pool, type, lane, civ);
check(riders() === 0, 'no snow: nobody out riding one');
w.snow.ground = 12; tick(); sledRider(w, pool, type, lane, civ);
const rode = [...w.vehicles.values()].find((x) => x.spec.id === 'snowmobile' && x !== v && x.seats[0]);
const rider = rode && w.peds.get(rode.seats[0]);
check(!!rider?.resident && w.registry.get(rode!)?.yard === 'ride', 'in snow a resident goes out riding their own');
if (rode) {
  const road = w.city.segs.find(s => s.axis === 'h' && s.x1 - s.x0 > 90)!;
  Object.assign(rode.body, { x: (road.x0 + road.x1) / 2, y: road.y0 });
  const r = w.registry.get(rode)!;
  removeVehicle(w, rode, true);
  const bay = r.slot?.startsWith('parking:') && w.city.parking[Number(r.slot.slice(8))];
  check(!!bay && r.at.x === bay.x && r.at.y === bay.y && w.registry.atSlot(r.slot!) === r,
    'a winter rider finishing an offscreen trip leaves the sled in a reserved parking space');
}
room.stop();

console.log(failures ? `${failures} FAILED` : 'all ok');
process.exit(failures ? 1 : 0);
