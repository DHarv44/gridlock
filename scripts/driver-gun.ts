// Headless check of the driver's one free hand (shared/sim/firingArc.ts oneHandOnly, server
// combat/driverGun.ts): getting in at the wheel of a car with a long gun out swaps it for the best
// one-handed gun carried (else fists); changing weapon there passes over the long ones, and a pick
// of one is refused; a passenger keeps a long gun; getting out, or over into a passenger's seat,
// gives back what was held getting in. Astride (a bike, a horse) the rider keeps what they hold.
// `npx tsx scripts/driver-gun.ts` (any universe: `npx tsx scripts/universe.ts redrock driver-gun`)
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-drivergun-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { RULES, VEHICLES, WEAPONS } = await import('../src/shared/packs');
const { giveWeapon, seatPed, spawnVehicle, unseatPed } = await import('../src/server/game/factory');
const { activeWeapon } = await import('../src/server/game/combat/fire');
const { firesFromSeat } = await import('../src/shared/sim/firingArc');
const { astride, flies } = await import('../src/shared/sim/kinds');
const { BTN } = await import('../src/shared/protocol');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('DGUN', RULES.citySeed);
room.stop();
const w = room.world;
const pl = room.join('Sam', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
const me = w.peds.get(pl.pid)!;

const type = VEHICLES.findIndex((s) => s.seats >= 2 && !astride(s) && !flies(s) && s.movement === 'wheels' && !s.weapons?.length && !s.trailer);
const long = WEAPONS.findIndex((s) => s.kind === 'hitscan' && s.hold === 'two' && !s.vehicleOnly && s.driveBy);
const short = WEAPONS.findIndex((s) => s.kind === 'hitscan' && s.hold === 'one' && s.driveBy);
const other = WEAPONS.findIndex((s, i) => i !== long && s.kind === 'hitscan' && s.hold === 'two' && !s.vehicleOnly);
if (type < 0 || long < 0 || short < 0) { console.log('no car, long drive-by gun or one-handed gun here: nothing to check'); process.exit(0); }
const spec = VEHICLES[type];
console.log(`a ${spec.id}, a ${WEAPONS[long].id} and a ${WEAPONS[short].id}`);
const car = spawnVehicle(w, type, me.body.x + 6, me.body.y, 0);
w.rebuildHashes();

let seq = 1;
const press = (btn: number, wish = -1) => { pl.queue.push([seq++, 0, 0, 0, 0, 0, btn, wish]); room.tick(); pl.queue.length = 0; room.tick(); };
const held = () => WEAPONS[me.weapons[me.wi].w].id;

check(!firesFromSeat(WEAPONS[long], 0, spec) && firesFromSeat(WEAPONS[short], 0, spec), 'at the wheel only the one-handed gun fires');
check(firesFromSeat(WEAPONS[long], 1, spec), 'a passenger can fire the long gun');

const iShort = giveWeapon(me, short, 60);
const iLong = giveWeapon(me, long, 60);
const iOther = other >= 0 ? giveWeapon(me, other, 60) : -1;
me.wi = iLong;
seatPed(w, me, car, 0);
check(held() === WEAPONS[short].id, `in at the wheel with the ${WEAPONS[long].id}: the ${held()} comes out instead`);
check(activeWeapon(w, me)?.index === short, 'and it\'s what fires');
press(BTN.next); press(BTN.next); press(BTN.prev);
check(WEAPONS[me.weapons[me.wi].w].hold !== 'two', `changing weapon at the wheel passes the long guns (${held()})`);
if (iOther >= 0) { press(0, iOther); check(me.wi !== iOther, 'picking a long gun at the wheel is refused'); }
me.wi = iShort;
// Over into the passenger's seat: the long gun's back.
seatPed(w, me, car, 1);
check(held() === WEAPONS[long].id, `over into the passenger's seat, the ${WEAPONS[long].id} is back`);
check(activeWeapon(w, me)?.index === long, 'and fires from there');
// Back at the wheel, then out: back to it again.
seatPed(w, me, car, 0);
check(held() === WEAPONS[short].id, 'back at the wheel, the one-handed gun');
unseatPed(w, me);
check(held() === WEAPONS[long].id, `out of the car, the ${WEAPONS[long].id} again`);
// Gone while driving (sold, dropped): nothing to give back, it keeps what it has.
seatPed(w, me, car, 0);
me.weapons.splice(iLong, 1);
me.wi = me.weapons.findIndex((h) => h.w === short);
unseatPed(w, me);
check(held() === WEAPONS[short].id, 'the long gun gone by then: still the one-handed one');
// Only the long gun and fists: fists at the wheel.
// (A player's guns are their gear's: set straight on the ped here.)
me.weapons = [...me.weapons.filter((h) => WEAPONS[h.w].kind === 'melee'), { w: long, ammo: 30, clip: WEAPONS[long].clip }];
me.wi = me.weapons.length - 1;
seatPed(w, me, car, 0);
check(WEAPONS[me.weapons[me.wi].w].hold === 'fist' || !WEAPONS[me.weapons[me.wi].w].driveBy, `no one-handed gun: empty-handed at the wheel (${held()})`);
unseatPed(w, me);
check(held() === WEAPONS[long].id, 'and the long gun back getting out');
// Astride, the rider keeps it.
const bikeType = VEHICLES.findIndex((s) => astride(s) && !flies(s) && s.seats >= 1);
if (bikeType >= 0) {
  const bike = spawnVehicle(w, bikeType, me.body.x - 6, me.body.y, 0);
  seatPed(w, me, bike, 0);
  check(held() === WEAPONS[long].id, `astride a ${VEHICLES[bikeType].id}, the long gun stays in hand`);
  unseatPed(w, me);
}

console.log(failures ? `${failures} check(s) failed` : 'all driver-gun checks passed');
process.exit(failures ? 1 : 0);
