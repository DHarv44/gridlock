// Headless checks of vehicle parts (shared/sim/parts.ts): hits wear the parts on the side they land,
// bullets puncture tyres, worn parts change how it drives (bent steering pulls, a flat front pulls
// its way, worn brakes stop late), a leaking radiator overheats the engine, duct tape and a toolkit
// patch it up only so far, a mechanic fixes what you choose for a price, Paint & Body does only the
// bodywork, and it all keeps when the car's put away.
// `npx tsx scripts/vehicle-parts.ts`
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dir = mkdtempSync(join(tmpdir(), 'gridlock-parts-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
const { ITEMS, RULES, SERVICES, itemIndex, vehicleIndex } = await import('../src/shared/packs');
const { VF } = await import('../src/shared/protocol');
const { DT } = await import('../src/shared/sim/physics');
const { freshParts, onRims } = await import('../src/shared/sim/parts');
const { repairPrice } = await import('../src/shared/sim/repairs');
const { removeVehicle, seatPed, spawnVehicle } = await import('../src/server/game/factory');
const { damageVehicle } = await import('../src/server/game/combat/damage');
const { updateOverheat, STEAM_FROM } = await import('../src/server/game/systems/overheat');
const { useItem } = await import('../src/server/game/items/itemUse');
const { carried, emptyGrids, itemsWhere, newU, stowItem } = await import('../src/server/game/items/gear');
const { buildSnapshot } = await import('../src/server/game/systems/snapshot');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const pct = (n: number) => `${Math.round(n * 100)}%`;

const room = new Room('PART', RULES.citySeed);
room.stop();
const joined = room.join('Driver', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const told: string[] = [];
const notify = w.notify.bind(w);
w.notify = (kind, text, to) => { if (to === pl) told.push(text); notify(kind, text, to); };

// A long straight street to drive down (east, +x).
const open = w.city.segs.find((s) => s.axis === 'h' && s.lanes > 1 && s.x1 - s.x0 > 120 && s.x0 > 500)!;
const car = spawnVehicle(w, vehicleIndex('sedan'), open.x0 + 15, open.y0, 0);
me.body.x = car.body.x; me.body.y = car.body.y;
seatPed(w, me, car, 0);
w.rebuildHashes();
const fresh = () => { car.parts = freshParts(); car.hp = car.spec.hp; car.dents = [0, 0, 0, 0]; car.heat = 0; car.heatTold = false; };
const ahead = (d: number) => ({ x: car.body.x + Math.cos(car.body.angle) * d, y: car.body.y + Math.sin(car.body.angle) * d });

// Hits wear the parts on their side.
{
  fresh();
  damageVehicle(w, car, 120, 0, ahead(50));
  const p = car.parts;
  check(p.radiator < 0.8 && p.steering < 0.9 && p.tyres[0] < 1 && p.brakes === 1 && p.tyres[2] === 1,
    `a front-end smash: radiator ${pct(p.radiator)}, steering ${pct(p.steering)}, front tyres ${pct(p.tyres[0])}; brakes and rear tyres untouched`);
  fresh();
  damageVehicle(w, car, 120, 0, ahead(-50));
  check(car.parts.brakes < 1 && car.parts.tyres[3] < 1 && car.parts.radiator === 1, `a rear-ender: brakes ${pct(car.parts.brakes)}, rear tyres ${pct(car.parts.tyres[3])}, radiator untouched`);
  fresh();
  const was = RULES.puncture;
  RULES.puncture = 1;
  const left = { x: car.body.x + Math.sin(car.body.angle) * 20, y: car.body.y - Math.cos(car.body.angle) * 20 };
  damageVehicle(w, car, 10, 0, left, true);
  RULES.puncture = was;
  check((car.parts.tyres[0] === 0 || car.parts.tyres[2] === 0) && car.parts.tyres[1] === 1 && car.parts.tyres[3] === 1,
    `a bullet from the left punctures a left tyre (${car.parts.tyres.map(pct).join(' ')})`);
  fresh();
  damageVehicle(w, car, 60, 0);
  check(car.hp < car.spec.hp && car.parts.radiator === 1, 'fire (no side) hurts only the engine');
}

// How it drives.
let seq = 0;
const tick = (gas: number, steer = 0) => { pl.wanted = 0; pl.heat = 0; pl.queue.push([++seq, 0, 0, gas, steer, me.aim, 0, -1]); room.tick(); };
const start = () => { car.body.x = open.x0 + 15; car.body.y = open.y0; car.body.angle = 0; car.body.vx = car.body.vy = car.body.av = 0; };
/** How far its heading wanders over `s` seconds of gas. */
const wander = (s: number) => { start(); for (let i = 0; i < s * 30; i++) tick(1); return car.body.angle; };
{
  fresh();
  const straight = wander(2.5);
  car.parts.steering = 0.2;
  const bent = wander(2.5);
  check(Math.abs(straight) < 0.01 && Math.abs(bent) > 0.05, `bent steering pulls it to one side (${bent.toFixed(3)} rad; straight ${straight.toFixed(3)})`);
  fresh();
  car.parts.tyres[0] = 0;
  const flat = wander(2.5);
  check(flat < -0.05, `a flat front-left pulls it left (${flat.toFixed(3)} rad)`);
  /** Metres from 20 m/s to a stop on the brakes. */
  const stopping = () => {
    start();
    car.body.vx = 20;
    const x0 = car.body.x;
    for (let i = 0; i < 300 && Math.hypot(car.body.vx, car.body.vy) > 0.6; i++) tick(-1);
    return car.body.x - x0;
  };
  fresh();
  const good = stopping();
  car.parts.brakes = 0;
  const worn = stopping();
  check(worn > good * 2, `worn-out brakes stop late (${worn.toFixed(1)} m vs ${good.toFixed(1)} m)`);
  fresh();
  car.parts.tyres[2] = 0; car.parts.tyres[3] = 0;
  check(onRims(car.parts) && !!((buildSnapshot(w, pl) as { you: { vparts?: number[] } }).you.vparts), 'both rears flat: on its rims, and the driver is sent its parts');
}

// A leaking radiator overheats the engine.
{
  fresh();
  car.parts.radiator = 0;
  car.ctl.throttle = 1;
  let steamAt = -1;
  for (let i = 0; i < 90 * 30; i++) {
    updateOverheat(w, DT);
    if (steamAt < 0 && (car.heat ?? 0) >= STEAM_FROM) steamAt = i / 30;
  }
  check(steamAt > 10 && steamAt < 60, `driving on a smashed radiator, it steams after ${steamAt.toFixed(0)} s`);
  check(told.filter((t) => t.includes('overheating')).length === 1, 'and the driver is told, once');
  check(Math.abs(car.hp - car.spec.hp * RULES.cookFloor) < 1 && !car.wrecked && car.burning < 0,
    `overheated it cooks the engine down to ${pct(car.hp / car.spec.hp)}, and seizes rather than burns`);
  const snap = buildSnapshot(w, pl) as { you: { vheat?: number } };
  check((snap.you.vheat ?? 0) >= 1, 'the driver is sent the heat');
  car.ctl.throttle = 0;
  car.seats[0] = 0;
  for (let i = 0; i < 30 * 30; i++) updateOverheat(w, DT);
  car.seats[0] = me.id;
  check((car.heat ?? 0) === 0, 'left to stand, it cools');
}

// Duct tape and a toolkit only go so far.
if (ITEMS.some((it) => it.id === 'tape')) {
  const tape = itemIndex('tape'), kit = itemIndex('toolkit');
  const upTo = (id: number) => (ITEMS[id].use as { upTo: number }).upTo;
  fresh();
  car.hp = car.spec.hp * 0.05; car.parts.radiator = 0.05; car.parts.tyres[1] = 0; car.dents = [200, 0, 0, 0];
  const empty = () => { for (const g of pl.gear.pockets) g.at.length = 0; };
  const uOf = (i: number) => itemsWhere(pl.gear, (t) => t.i === i)[0]?.u ?? -1;
  empty();
  stowItem(pl.gear.pockets, tape, 20);
  const tapeU = uOf(tape);
  for (let i = 0; i < 20; i++) useItem(w, pl, me, tapeU);
  const left = itemsWhere(pl.gear, (t) => t.i === tape)[0]?.n ?? 0;
  check(Math.abs(car.hp / car.spec.hp - upTo(tape)) < 0.01 && Math.abs(car.parts.radiator - upTo(tape)) < 0.01,
    `duct tape gets the engine and radiator to ${pct(upTo(tape))} and no further (${pct(car.hp / car.spec.hp)}, ${pct(car.parts.radiator)}; ${left} rolls left over)`);
  check(left > 0 && useItem(w, pl, me, tapeU).includes('mechanic'), 'past that it says so, and keeps the tape');
  check(car.parts.tyres[1] === 0 && car.dents[0] === 200, 'it doesn\'t fix a flat or the bodywork');
  // A toolkit is bigger than a pocket: on with a daypack to carry it.
  const pack = itemIndex('daypack');
  pl.gear.slots.backpack = { u: newU(), i: pack, n: 1, grids: emptyGrids(pack) };
  stowItem(carried(pl.gear), kit, 5);
  const kitU = uOf(kit);
  for (let i = 0; i < 5; i++) useItem(w, pl, me, kitU);
  check(Math.abs(car.hp / car.spec.hp - upTo(kit)) < 0.01 && Math.abs(car.parts.radiator - upTo(kit)) < 0.01,
    `a toolkit gets them to ${pct(upTo(kit))} (${pct(car.hp / car.spec.hp)}, ${pct(car.parts.radiator)})`);
  empty();
  delete pl.gear.slots.backpack;
}

// The mechanic's: choose what to fix, pay for it.
const shop = w.city.services.find((s) => SERVICES[s.spec].verb === 'mechanic');
check(!!shop, `there are mechanics in town (${w.city.services.filter((s) => SERVICES[s.spec].verb === 'mechanic').length})`);
if (shop) {
  fresh();
  const at = shop.pad ?? shop;
  car.body.x = at.x; car.body.y = at.y; car.body.vx = car.body.vy = 0;
  me.body.x = at.x; me.body.y = at.y;
  w.rebuildHashes();
  car.hp = car.spec.hp * 0.5; car.parts.radiator = 0.3; car.parts.tyres = [0, 1, 1, 0.5]; car.dents = [150, 0, 0, 0];
  pl.cash = 100000; pl.bank = 0;
  const price = repairPrice(car.spec, { health: 0.5, parts: car.parts }, 'radiator');
  check(room.econ.buy(pl, 'repair', 'radiator', shop.id) === null && car.parts.radiator === 1 && pl.cash === 100000 - price,
    `the radiator alone: fixed for $${price}`);
  check(car.hp === car.spec.hp * 0.5 && car.parts.tyres[0] === 0, 'and only the radiator');
  const cash = pl.cash;
  check(room.econ.buy(pl, 'repair', 'all', shop.id) === null && car.hp === car.spec.hp && car.parts.tyres.every((t) => t === 1) && pl.cash < cash,
    `fix everything: engine and tyres too, $${cash - pl.cash}`);
  check(car.dents[0] === 150, 'the mechanic leaves the bodywork');
  check(room.econ.buy(pl, 'repair', 'all', shop.id) === 'Nothing wrong with that.', 'nothing left to fix: nothing charged');
  car.parts.brakes = 0; pl.cash = 1;
  check(room.econ.buy(pl, 'repair', 'brakes', shop.id) === 'Not enough money.' && car.parts.brakes === 0, 'no money, no brakes');
  // Paint & Body: the dents and the paint, nothing under the bonnet.
  const body = w.city.services.find((s) => SERVICES[s.spec].verb === 'respray' && s.pad);
  if (body?.pad) {
    car.body.x = body.pad.x; car.body.y = body.pad.y; me.body.x = body.pad.x; me.body.y = body.pad.y;
    w.rebuildHashes();
    pl.cash = 100000; car.hp = car.spec.hp * 0.5; car.parts.radiator = 0.3;
    const err = room.econ.buy(pl, 'respray', '', body.id);
    check(err === null && car.dents.every((d) => d === 0) && car.hp === car.spec.hp * 0.5 && car.parts.radiator === 0.3,
      `Paint & Body knocks out the dents, leaves the engine and parts${err ? ` (${err})` : ''}`);
  }
}

// It keeps when the car's put away and brought back.
{
  fresh();
  car.parts.steering = 0.4; car.parts.tyres[2] = 0; car.dents = [0, 80, 0, 0];
  me.vehicle = 0; car.seats[0] = 0;
  const r = w.registry.get(car)!;
  removeVehicle(w, car, true);
  const back = w.registry.show(r);
  check(Math.abs(back.parts.steering - 0.4) < 0.01 && back.parts.tyres[2] === 0 && back.dents[1] === 80, 'put away and brought back, its parts and dents keep');
}

check(VF.steam > VF.rims, 'steam has its own flag');
console.log(failures ? `${failures} check(s) failed` : 'all vehicle parts checks passed');
process.exit(failures ? 1 : 0);
