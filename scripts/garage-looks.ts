// Headless checks of the garage's decals and armor (packs CarPart.decal / armor, shared/garage.ts):
// every car the garage works on takes decals, and its look code carries them to everyone; armor
// only on the cars marked armorable, heavier and slower through the shared physics. At the body
// shop on a character's own sedan: armor bought and fitted, the car takes half the damage, no bullet
// punctures its tires, nobody drags its driver out; decal and armor kept in another game.
// `npx tsx scripts/garage-looks.ts`
import { rmSync } from 'node:fs';
process.env.GRIDLOCK_DATA = 'data-smoke/garage-looks';
rmSync('data-smoke/garage-looks', { recursive: true, force: true });
const { RULES, SERVICES, UNIVERSE, VEHICLES, vehicleIndex } = await import('../src/shared/packs');
const { stepVehicle } = await import('../src/shared/sim/physics');
const { tunedSpec } = await import('../src/shared/sim/tuning');
const { fitted, isArmored, lookCode, lookOf, menuFor, partById, partsFor, takes } = await import('../src/shared/garage');
import type { StaticWorld } from '../src/shared/world/collision';
import type { Body, Controls } from '../src/shared/sim/physics';
import type { CarMods, VehicleSpec } from '../src/shared/packs';

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const DT = 1 / 30;
const open = { resolveObb: () => null, gradeAt: () => 0, cliff: () => null } as unknown as StaticWorld;
const ctl = (o: Partial<Controls> = {}): Controls => ({ mx: 0, my: 0, throttle: 0, steer: 0, handbrake: false, sprint: false, up: false, down: false, ...o } as Controls);
const sedan = VEHICLES[vehicleIndex('sedan')];
const mods = (...ids: string[]): CarMods => {
  const fit: CarMods['fit'] = {};
  for (const id of ids) fit[partById(id)!.slot] = id;
  return { fit, own: ids };
};
/** Seconds to 20 m/s from rest, and the speed after 20 s flat out. */
function run(s: VehicleSpec): [number, number] {
  const b: Body = { x: 0, y: 0, angle: 0, vx: 0, vy: 0, av: 0, alt: 0 };
  let t = 0;
  for (let i = 0; i < 30 * 20; i++) {
    stepVehicle(b, s, ctl({ throttle: 1 }), DT, open, true, undefined, undefined, 0);
    if (!t && b.vx >= 20) t = (i + 1) * DT;
  }
  return [t, b.vx];
}

// Decals.
const decals = partsFor(sedan, 'decal').filter((p) => p.decal);
check(decals.length >= 5 && decals.every((p) => p.decal!.colors.length > 0), `Bayhaven's decals: ${decals.map((p) => p.name).join(', ')}`);
check(menuFor(sedan).some((h) => h.name === 'Decals'), 'a sedan has a Decals heading');
const all = mods('finish_matte', 'decal_flames', 'armor_plate', 'lift_kit', 'tires_chains', 'suspension_sport');
const suv = VEHICLES[vehicleIndex('suv')];
const parts = lookOf(lookCode(suv, all));
check(parts.decal?.id === 'decal_flames' && parts.armor?.id === 'armor_plate' && parts.finish?.id === 'finish_matte' && parts.lift?.id === 'lift_kit' && parts.tires?.id === 'tires_chains' && parts.suspension?.id === 'suspension_sport',
  `everything that shows rides in the look code together (${lookCode(suv, all)})`);

// Armor.
const plate = partById('armor_plate')!;
const plain = VEHICLES.find((v) => v.movement === 'wheels' && !v.armorable && !v.armored && takes(v, partById('decal_stripes')!))!;
check(takes(sedan, plate) && !takes(plain, plate) && !menuFor(plain).some((h) => h.slots.includes('armor')), `armor fits a sedan, not a ${plain.name} (no Armor heading)`);
check(!isArmored(sedan, undefined) && isArmored(sedan, mods('armor_plate')), 'armor makes it count as armored');
const heavy = tunedSpec(sedan, mods('armor_plate'));
const [t0, v0] = run(sedan), [t1, v1] = run(heavy);
check(heavy.mass > sedan.mass * 1.3 && t1 > t0 && v1 < v0, `armored it's heavier (${Math.round(heavy.mass)} kg) and slower: to 20 m/s in ${t1.toFixed(2)} s (${t0.toFixed(2)}), ${v1.toFixed(1)} m/s flat out (${v0.toFixed(1)})`);

// At the body shop, on a character's own sedan.
const { Room } = await import('../src/server/room');
const { progressOf, sanitizeCharacter } = await import('../src/server/characters');
const { seatPed } = await import('../src/server/game/factory');
const { damageVehicle } = await import('../src/server/game/combat/damage');
const { draggable } = await import('../src/server/game/ai/dragOut');
const conn = { send: () => {}, close: () => {} };
const char = sanitizeCharacter({ id: 'looks01', universe: UNIVERSE.id, name: 'Plates', look: {}, created: 1, lastPlayed: 1, cash: 0, bank: 90000, garage: [], felonies: {}, crimes: {}, deaths: 0, respect: {} })!;
const room = new Room('LOOKS1', RULES.citySeed);
room.stop();
const pl = room.join('Plates', conn, char);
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
check(!!draggable(w, me), 'unarmored, someone could drag the driver out');

/** Tires punctured by `n` bullets into its left side. */
function shoot(n: number): { flat: number } {
  car.hp = car.spec.hp;
  car.parts.tyres = [1, 1, 1, 1];
  for (let i = 0; i < n; i++) {
    damageVehicle(w, car, 4, 0, { x: car.body.x, y: car.body.y - 50 }, true);
    car.hp = Math.max(car.hp, car.spec.hp * 0.5);
  }
  car.hp = car.spec.hp;
  const flat = car.parts.tyres.filter((t) => t <= 0).length;
  car.parts.tyres = [1, 1, 1, 1];
  return { flat };
}
const hit = (amount: number) => { car.hp = car.spec.hp; damageVehicle(w, car, amount, 0, { x: car.body.x + 50, y: car.body.y }); const lost = car.spec.hp - car.hp; car.hp = car.spec.hp; return lost; };
const bare = hit(40), bareShots = shoot(300);
check(bareShots.flat > 0, `unarmored, 300 bullets in its side flatten ${bareShots.flat} tire(s)`);
const decal = partById('decal_number')!;
let bank = pl.bank;
check(room.econ.buy(pl, 'mod', plate.id, shop.id) === null && fitted(car.spec, car.mods, 'armor') === plate && pl.bank === bank - plate.price, `${plate.name} fitted for $${plate.price}`);
bank = pl.bank;
check(room.econ.buy(pl, 'mod', decal.id, shop.id) === null && fitted(car.spec, car.mods, 'decal') === decal && pl.bank === bank - decal.price, `${decal.name} fitted for $${decal.price}`);
const armored = hit(40), armoredShots = shoot(300);
check(Math.abs(armored - bare * plate.armor!.hull) < 1e-6, `armored, a hit costs it ${armored.toFixed(1)} health (${bare.toFixed(1)} without)`);
check(armoredShots.flat === 0, 'and no bullet flattens a tire');
check(!draggable(w, me), 'nobody can drag the driver out of it');
check(tunedSpec(car.spec, car.mods).mass > car.spec.mass, 'the server drives it heavy');

const back = sanitizeCharacter({ ...char, ...JSON.parse(JSON.stringify(progressOf(pl))) })!;
const room2 = new Room('LOOKS2', RULES.citySeed);
room2.stop();
const pl2 = room2.join('Plates', conn, back);
if (typeof pl2 === 'string') throw new Error(pl2);
room2.stop();
const rec = [...room2.world.registry.owned('player:' + pl2.ownerKey) ?? []].find((r) => r.model === 'sedan')!;
const again = room2.world.registry.show(rec);
check(fitted(again.spec, again.mods, 'armor') === plate && fitted(again.spec, again.mods, 'decal') === decal && lookOf(lookCode(again.spec, again.mods)).decal === decal,
  'in another game the sedan has its armor and race number, and everyone sees them');

console.log(failures ? `${failures} FAILED` : 'all looks and armor checks passed');
process.exit(failures ? 1 : 0);
