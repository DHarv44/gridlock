// Headless checks of the garage's performance parts (packs CarPart.tune / stance / nitro, shared/sim/
// tuning.ts): through the shared physics, each engine stage pulls away quicker and goes faster; sport
// and lowered springs hold a slide better, the lowered car worse in snow; a lift kit (trucks and SUVs
// only) pulls away better in fresh snow and corners worse; nitrous, held on the gas, pulls harder
// while the bottle lasts. At the body shop: bought and fitted, the server burns the bottle as you
// boost, a refill fills it, and the parts and what's left in the bottle are kept in another game.
// `npx tsx scripts/garage-performance.ts`
import { rmSync } from 'node:fs';
process.env.GRIDLOCK_DATA = 'data-smoke/garage-performance';
rmSync('data-smoke/garage-performance', { recursive: true, force: true });
const { CAR_PARTS, RULES, SERVICES, UNIVERSE, VEHICLES, vehicleIndex } = await import('../src/shared/packs');
const { stepVehicle } = await import('../src/shared/sim/physics');
const { driveSpec, nitroOn, tunedSpec } = await import('../src/shared/sim/tuning');
const { fitted, lookCode, lookOf, menuFor, partById, partsFor, stanceOf } = await import('../src/shared/garage');
const { BTN } = await import('../src/shared/protocol');
import type { StaticWorld } from '../src/shared/world/collision';
import type { Body, Controls } from '../src/shared/sim/physics';
import type { CarMods, VehicleSpec } from '../src/shared/packs';

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const DT = 1 / 30;
const open = { resolveObb: () => null, gradeAt: () => 0, cliff: () => null } as unknown as StaticWorld;
const ctl = (o: Partial<Controls> = {}): Controls => ({ mx: 0, my: 0, throttle: 0, steer: 0, handbrake: false, sprint: false, up: false, down: false, ...o } as Controls);
const body = (vx: number, vy = 0): Body => ({ x: 0, y: 0, angle: 0, vx, vy, av: 0, alt: 0 });
const fresh = 12; // six inches of fresh snow (sim/snow.ts: half-inches)
const sedan = VEHICLES[vehicleIndex('sedan')], pickup = VEHICLES[vehicleIndex('pickup')];
const mods = (...ids: string[]): CarMods => {
  const fit: CarMods['fit'] = {};
  for (const id of ids) fit[partById(id)!.slot] = id;
  return { fit, own: ids };
};
const with_ = (s: VehicleSpec, ...ids: string[]): VehicleSpec => tunedSpec(s, ids.length ? mods(...ids) : undefined);

/** Seconds to pull away to `to` m/s, full throttle. */
function pullAway(s: VehicleSpec, to: number, code = 0): number {
  const b = body(0);
  let i = 0;
  for (; i < 30 * 40 && b.vx < to; i++) stepVehicle(b, s, ctl({ throttle: 1 }), DT, open, true, undefined, undefined, code);
  return i * DT;
}
/** Speed after 20 s flat out from 15 m/s. */
function flatOut(s: VehicleSpec): number {
  const b = body(15);
  for (let i = 0; i < 30 * 20; i++) stepVehicle(b, s, ctl({ throttle: 1 }), DT, open, true, undefined, undefined, 0);
  return Math.hypot(b.vx, b.vy);
}
/** Sideways speed left a third of a second into a 4 m/s slide at 15 m/s (less: a better hold). */
function slide(s: VehicleSpec): number {
  const b = body(15, 4);
  for (let i = 0; i < 10; i++) stepVehicle(b, s, ctl({ throttle: 0.3 }), DT, open, true, undefined, undefined, 0);
  return Math.abs(b.vy);
}
/** Radians turned in two seconds of full lock at 14 m/s. */
function corner(s: VehicleSpec): number {
  const b = body(14);
  for (let i = 0; i < 60; i++) stepVehicle(b, s, ctl({ throttle: 0.4, steer: 1 }), DT, open, true, undefined, undefined, 0);
  return Math.abs(b.angle);
}
const f1 = (n: number) => n.toFixed(1), f2 = (n: number) => n.toFixed(2);

// Engine stages.
const stages = ['engine_stock', 'engine_1', 'engine_2', 'engine_3'];
check(stages.every((id) => partById(id)), `Bayhaven's engines: ${partsFor(sedan, 'engine').map((p) => p.name).join(', ')}`);
const engines = stages.map((id) => (id === 'engine_stock' ? sedan : with_(sedan, id)));
const t20 = engines.map((s) => pullAway(s, 20)), top = engines.map(flatOut);
check(t20.every((t, i) => i === 0 || t < t20[i - 1]), `each stage pulls away quicker: to 20 m/s in ${t20.map(f2).join(' > ')} s`);
check(top.every((v, i) => i === 0 || v > top[i - 1]), `and goes faster: ${top.map(f1).join(' < ')} m/s flat out`);

// Suspension.
const springs = [sedan, with_(sedan, 'suspension_sport'), with_(sedan, 'suspension_lowered')].map(slide);
check(springs[1] < springs[0] && springs[2] < springs[1], `sport then lowered springs hold a slide better: ${springs.map(f2).join(' > ')} m/s left`);
const lowSnow = pullAway(with_(sedan, 'suspension_lowered'), 10, fresh), stockSnow = pullAway(sedan, 10, fresh);
check(lowSnow > stockSnow, `a lowered car's worse in fresh snow (to 10 m/s ${f2(lowSnow)} s, stock ${f2(stockSnow)} s)`);

// Lift kit.
const lift = partById('lift_kit')!;
check(!partsFor(sedan, 'lift').some((p) => !p.stock) && partsFor(pickup, 'lift').includes(lift), 'a lift kit fits a pickup, not a sedan');
check(menuFor(pickup).find((h) => h.slots.includes('lift'))?.name === 'Suspension', 'the pickup\'s lift kit is under Suspension');
const liftSnow = pullAway(with_(pickup, 'lift_kit'), 10, fresh), pickSnow = pullAway(pickup, 10, fresh);
check(liftSnow < pickSnow, `lifted, the pickup pulls away better in fresh snow (${f2(liftSnow)} s, stock ${f2(pickSnow)} s)`);
const liftTurn = corner(with_(pickup, 'lift_kit')), pickTurn = corner(pickup);
check(liftTurn < pickTurn, `and corners worse (${f2(liftTurn)} rad in two seconds of full lock, stock ${f2(pickTurn)})`);
const stance = stanceOf(lookOf(lookCode(pickup, mods('lift_kit'))));
check(stance.ride > 0.2 && stance.wheels > 1, `it sits higher on bigger wheels (ride +${f2(stance.ride)} m, wheels ×${stance.wheels})`);
check(stanceOf(lookOf(lookCode(sedan, mods('suspension_lowered')))).ride < 0, 'a lowered car sits lower');

// Nitrous.
const kit = CAR_PARTS.find((p) => p.slot === 'nitrous' && p.nitro)!;
const full: CarMods = { fit: { nitrous: kit.id }, own: [kit.id], nitro: kit.nitro!.seconds }, empty: CarMods = { ...full, nitro: 0 };
const boost = (m: CarMods, held: boolean) => {
  const b = body(10);
  for (let i = 0; i < 60; i++) stepVehicle(b, driveSpec(sedan, m, held, 1), ctl({ throttle: 1 }), DT, open, true, undefined, undefined, 0);
  return b.vx;
};
const plainRun = boost(full, false), nosRun = boost(full, true), dryRun = boost(empty, true);
check(nosRun > plainRun + 1, `held on the gas, nitrous pulls harder (${f1(nosRun)} m/s after two seconds, ${f1(plainRun)} without)`);
check(Math.abs(dryRun - plainRun) < 1e-6 && !nitroOn(sedan, empty, true, 1) && !nitroOn(sedan, full, true, 0), 'not with the bottle empty, or off the gas');
check(!partsFor(VEHICLES[vehicleIndex('streetbike')], 'nitrous').some((p) => p.nitro), 'a motorbike takes no nitrous');

// At the body shop, on a character's own sedan.
const { Room } = await import('../src/server/room');
const { progressOf, sanitizeCharacter } = await import('../src/server/characters');
const { seatPed } = await import('../src/server/game/factory');
const { processPlayers } = await import('../src/server/game/systems/players');
const conn = { send: () => {}, close: () => {} };
const char = sanitizeCharacter({ id: 'perf01', universe: UNIVERSE.id, name: 'Tuner', look: {}, created: 1, lastPlayed: 1, cash: 0, bank: 90000, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {} })!;
const room = new Room('PERF1', RULES.citySeed);
room.stop();
const pl = room.join('Tuner', conn, char);
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
w.gameMinutes = 12 * 60;
const me = w.peds.get(pl.pid)!;
const dealer = w.city.services.find((s) => SERVICES[s.spec].verb === 'dealer' && SERVICES[s.spec].stock?.includes('sedan'))!;
const shop = w.city.services.find((s) => SERVICES[s.spec].verb === 'respray')!;
Object.assign(me.body, { x: dealer.x, y: dealer.y });
check(room.econ.buy(pl, 'vehicle', 'sedan', dealer.id) === null, 'bought a sedan');
const car = w.vehicles.get(pl.garageCar)!;
const at = shop.pad ?? shop;
Object.assign(car.body, { x: at.x, y: at.y, vx: 0, vy: 0, angle: 0 });
seatPed(w, me, car, 0);
const stage2 = partById('engine_2')!;
let bank = pl.bank;
check(room.econ.buy(pl, 'mod', stage2.id, shop.id) === null && fitted(car.spec, car.mods, 'engine') === stage2 && pl.bank === bank - stage2.price, `${stage2.name} fitted for $${stage2.price}`);
check(tunedSpec(car.spec, car.mods).accel > car.spec.accel, 'the server drives it with the stage 2 engine');
check(room.econ.buy(pl, 'mod', 'lift_kit', shop.id) !== null, 'no lift kit for a sedan');
bank = pl.bank;
check(room.econ.buy(pl, 'mod', kit.id, shop.id) === null && car.mods?.nitro === kit.nitro!.seconds && pl.bank === bank - kit.price, `${kit.name} fitted for $${kit.price}, the bottle full (${kit.nitro!.seconds} s)`);
check(room.econ.buy(pl, 'mod', kit.id, shop.id) === 'The bottle\'s full.', 'a full bottle needs no refill');
// Two seconds on the gas with the gallop action held: the server burns the bottle.
let seq = 1;
for (let i = 0; i < 60; i++) { pl.queue.push([seq++, 0, 0, 1, 0, 0, BTN.sprint, -1]); processPlayers(w, DT); }
const left = car.mods?.nitro ?? 0;
check(left < kit.nitro!.seconds - 1.5 && left > 0, `boosting burns the bottle (${f1(left)} s left after two seconds)`);
check(pl.mods?.find((e) => e.id === w.registry.get(car)?.car)?.mods === car.mods, 'the character keeps the same mods as the car');
Object.assign(car.body, { x: at.x, y: at.y, vx: 0, vy: 0 });
bank = pl.bank;
check(room.econ.buy(pl, 'mod', kit.id, shop.id) === null && car.mods?.nitro === kit.nitro!.seconds && pl.bank === bank - kit.nitro!.refill, `refilled for $${kit.nitro!.refill}`);
for (let i = 0; i < 30; i++) { pl.queue.push([seq++, 0, 0, 1, 0, 0, BTN.sprint, -1]); processPlayers(w, DT); }
const kept = car.mods?.nitro ?? 0;

const back = sanitizeCharacter({ ...char, ...JSON.parse(JSON.stringify(progressOf(pl))) })!;
const room2 = new Room('PERF2', RULES.citySeed);
room2.stop();
const pl2 = room2.join('Tuner', conn, back);
if (typeof pl2 === 'string') throw new Error(pl2);
room2.stop();
const rec = [...room2.world.registry.owned('player:' + pl2.ownerKey) ?? []].find((r) => r.model === 'sedan')!;
const again = room2.world.registry.show(rec);
check(fitted(again.spec, again.mods, 'engine') === stage2 && fitted(again.spec, again.mods, 'nitrous') === kit, 'in another game the sedan has its engine and nitrous');
check(Math.abs((again.mods?.nitro ?? 0) - kept) < 0.01, `and what was left in the bottle (${f1(kept)} s)`);

console.log(failures ? `${failures} FAILED` : 'all performance checks passed');
process.exit(failures ? 1 : 0);
