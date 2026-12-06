// Headless checks of the garage's tires (packs CarPart.tune, shared/sim/tuning.ts on top of the snow's
// grip, sim/snow.ts): through the shared physics, in six inches of fresh snow and in the drifts off the
// road a car on chains pulls away and stops best, studs next, all-seasons next, then its factory
// tires, performance tires worst; on a dry road chains and studs hold a slide worse than factory tires
// and performance tires better; chains won't go fast; bikes take no tires. At the body shop: bought
// and fitted, driven on by the server, kept in the save and on the car in another game.
// `npx tsx scripts/garage-tires.ts`
import { rmSync } from 'node:fs';
process.env.GRIDLOCK_DATA = 'data-smoke/garage-tires';
rmSync('data-smoke/garage-tires', { recursive: true, force: true });
const { CAR_PARTS, RULES, SERVICES, UNIVERSE, VEHICLES, vehicleIndex } = await import('../src/shared/packs');
const { stepVehicle } = await import('../src/shared/sim/physics');
const { PACKED } = await import('../src/shared/sim/snow');
const { tireNoise, tunedSpec } = await import('../src/shared/sim/tuning');
const { fitted, menuFor, partById, partsFor } = await import('../src/shared/garage');
import type { StaticWorld } from '../src/shared/world/collision';
import type { Body, Controls } from '../src/shared/sim/physics';
import type { CarMods, VehicleSpec } from '../src/shared/packs';

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const DT = 1 / 30;
const open = { resolveObb: () => null, gradeAt: () => 0, cliff: () => null } as unknown as StaticWorld;
const ctl = (o: Partial<Controls> = {}): Controls => ({ mx: 0, my: 0, throttle: 0, steer: 0, handbrake: false, sprint: false, up: false, down: false, ...o } as Controls);
const body = (vx: number, vy = 0): Body => ({ x: 0, y: 0, angle: 0, vx, vy, av: 0, alt: 0 });
const surface = (inches: number, packed = false) => Math.round(inches * 2) | (packed ? PACKED : 0);
const sedan = VEHICLES[vehicleIndex('sedan')];
const on = (id: string): VehicleSpec => tunedSpec(sedan, id === 'tires_stock' ? undefined : { fit: { tires: id }, own: [id] });

/** Seconds to pull away to 10 m/s, full throttle. */
function pullAway(s: VehicleSpec, code: number): number {
  const b = body(0);
  let i = 0;
  for (; i < 30 * 30 && b.vx < 10; i++) stepVehicle(b, s, ctl({ throttle: 1 }), DT, open, true, undefined, undefined, code);
  return i * DT;
}
/** Meters to stop from 15 m/s. */
function stopping(s: VehicleSpec, code: number): number {
  const b = body(15);
  for (let i = 0; i < 30 * 20 && Math.hypot(b.vx, b.vy) > 0.3; i++) stepVehicle(b, s, ctl({ throttle: -1 }), DT, open, true, undefined, undefined, code);
  return b.x;
}
/** Sideways speed left (m/s) a third of a second into a 4 m/s slide at 15 m/s: less, a better hold. */
function slide(s: VehicleSpec, code: number): number {
  const b = body(15, 4);
  for (let i = 0; i < 10; i++) stepVehicle(b, s, ctl({ throttle: 0.3 }), DT, open, true, undefined, undefined, code);
  return Math.abs(b.vy);
}
/** Speed after 15 s flat out from 15 m/s on a dry road. */
function flatOut(s: VehicleSpec): number {
  const b = body(15);
  for (let i = 0; i < 30 * 15; i++) stepVehicle(b, s, ctl({ throttle: 1 }), DT, open, true, undefined, undefined, 0);
  return Math.hypot(b.vx, b.vy);
}

const ids = ['tires_chains', 'tires_studded', 'tires_allseason', 'tires_stock', 'tires_performance'];
const f1 = (n: number) => n.toFixed(1), f2 = (n: number) => n.toFixed(2);
check(ids.every((id) => partById(id)) && partsFor(sedan, 'tires').length >= ids.length + 1, `Bayhaven's tires: ${partsFor(sedan, 'tires').map((p) => p.name).join(', ')}`);
// Packed snow (a plowed street, near ice): studs bite best, chains and studs both beat factory tires.
const packed = surface(3, true), pt = ids.map((id) => pullAway(on(id), packed));
check(pt[1] <= Math.min(...pt) && pt[0] < pt[3] && pt[1] < pt[3], `packed snow: studs pull away best (${ids.map((id, i) => `${partById(id)!.name} ${f2(pt[i])} s`).join(', ')})`);
for (const [what, code] of [['six inches of fresh snow', surface(6)], ['packed snow', packed], ['the drifts off the road', surface(9)]] as const) {
  const t = ids.map((id) => pullAway(on(id), code)), d = ids.map((id) => stopping(on(id), code));
  // Never better than the tires before it (the worst can meet at the snow's floors), chains well
  // ahead of factory tires.
  const ordered = (xs: number[]) => xs.every((x, i) => i === 0 || x >= xs[i - 1] - 1e-9) && xs[0] < xs[3] * 0.97;
  if (code !== packed) check(ordered(t), `${what}: to 10 m/s in ${ids.map((id, i) => `${partById(id)!.name} ${f2(t[i])} s`).join(', ')}`);
  check(ordered(d), `${what}: stops from 15 m/s in ${d.map(f1).join(' ≤ ')} m (same order)`);
}
const dry = ids.map((id) => slide(on(id), 0));
check(dry[0] > dry[1] && dry[1] > dry[3] && dry[4] < dry[3], `a dry road: a slide's left at ${ids.map((id, i) => `${partById(id)!.name} ${f2(dry[i])}`).join(', ')} m/s (chains worst, studs next, performance best)`);
const fast = flatOut(on('tires_chains')), stock = flatOut(on('tires_stock'));
check(fast <= 22.05 && stock > 25, `chains hold it to ${f1(fast)} m/s flat out (factory tires: ${f1(stock)})`);
check(tireNoise(sedan, { fit: { tires: 'tires_chains' }, own: [] }) > tireNoise(sedan, { fit: { tires: 'tires_studded' }, own: [] }) && tireNoise(sedan, undefined) === 0,
  'chains are louder than studs, factory tires quiet');
const bike = VEHICLES[vehicleIndex('streetbike')];
check(partsFor(bike, 'tires').every((p) => p.stock) && !menuFor(bike).some((h) => h.slots.includes('tires')), 'a motorbike takes no tires (no Tires heading)');
check(menuFor(sedan).some((h) => h.name === 'Tires'), 'a sedan has a Tires heading');
check(tunedSpec(sedan, { fit: { tires: 'tires_chains' }, own: [] }) === tunedSpec(sedan, { fit: { tires: 'tires_chains' }, own: ['x'] }), 'the same parts, the same tuned spec (cached)');

// At the body shop, on a character's own sedan.
const { Room } = await import('../src/server/room');
const { progressOf, sanitizeCharacter } = await import('../src/server/characters');
const { seatPed } = await import('../src/server/game/factory');
const conn = { send: () => {}, close: () => {} };
const char = sanitizeCharacter({ id: 'tires01', universe: UNIVERSE.id, name: 'Chains', look: {}, created: 1, lastPlayed: 1, cash: 0, bank: 50000, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {} })!;
const room = new Room('TIRES1', RULES.citySeed);
room.stop();
const pl = room.join('Chains', conn, char);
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
Object.assign(car.body, { x: at.x, y: at.y, vx: 0, vy: 0 });
seatPed(w, me, car, 0);
const before = pl.bank;
const chains = CAR_PARTS.find((p) => p.id === 'tires_chains')!;
check(room.econ.buy(pl, 'mod', chains.id, shop.id) === null && fitted(car.spec, car.mods, 'tires') === chains && pl.bank === before - chains.price, `snow chains fitted for $${chains.price}`);
check(tunedSpec(car.spec, car.mods).maxSpeed <= 22, 'the server drives it on chains (top speed held down)');
check(room.econ.buy(pl, 'mod', 'tires_stock', shop.id) === null && !!fitted(car.spec, car.mods, 'tires')?.stock && tunedSpec(car.spec, car.mods) === car.spec, 'factory tires back on for nothing: it drives as it came');
check(room.econ.buy(pl, 'mod', chains.id, shop.id) === null && pl.bank === before - chains.price, 'chains back on, free: the car has them');
const back = sanitizeCharacter({ ...char, ...JSON.parse(JSON.stringify(progressOf(pl))) })!;
const room2 = new Room('TIRES2', RULES.citySeed);
room2.stop();
const pl2 = room2.join('Chains', conn, back);
if (typeof pl2 === 'string') throw new Error(pl2);
room2.stop();
const rec = [...room2.world.registry.owned('player:' + pl2.ownerKey) ?? []].find((r) => r.model === 'sedan')!;
const again = room2.world.registry.show(rec);
const mods: CarMods | undefined = again.mods;
check(fitted(again.spec, mods, 'tires') === chains && tunedSpec(again.spec, mods).maxSpeed <= 22, 'in another game the sedan comes on its chains');

console.log(failures ? `${failures} FAILED` : 'all tire checks passed');
process.exit(failures ? 1 : 0);
