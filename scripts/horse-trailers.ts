// Headless checks of horse country's dually and horse trailers (pack horseTrailers.ts, engine
// systems/hitching.ts, trailers.ts, horseboxes.ts): the dually backs up to a standing two-horse
// trailer and hitches on; the trailer follows and swings through a turn; backed carelessly it
// jack-knifes and jams; the Hitch key leaves it standing. Your horse walks up the ramp and rides
// inside, a stranger's horse doesn't, the trailer fills; the horse comes back down to your whistle
// wherever the trailer's been towed. The gooseneck couples over the rear axle.
// `npx tsx scripts/horse-trailers.ts`
import { rmSync } from 'node:fs';
process.env.GRIDLOCK_DATA = 'data-smoke/horse-trailers';
rmSync('data-smoke/horse-trailers', { recursive: true, force: true });
const { Room } = await import('../src/server/room');
const { RULES, VEHICLES, vehicleIndex } = await import('../src/shared/packs');
const { stepVehicle, trailerCentre, trailerFold } = await import('../src/shared/sim/physics');
const { wrapAngle } = await import('../src/shared/math');
const { spawnVehicle, seatPed } = await import('../src/server/game/factory');
const { updateTrailers } = await import('../src/server/game/systems/trailers');
const { toggleHitch } = await import('../src/server/game/systems/hitching');
const { callMount } = await import('../src/server/game/systems/mounts');
const { LANE_W } = await import('../src/shared/world/cityTypes');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const spec = (id: string) => VEHICLES[vehicleIndex(id)];

// The pack: the rigs' hitches meet the dually's receiver ball and gooseneck ball.
const dually = spec('dually'), bp = spec('horse_rig'), gn = spec('goose_rig');
check(bp.hitch?.team === 'dually' && spec(bp.hitch.wagon).hitchAs === 'horse_rig', 'the two-horse trailer hitches to a dually');
check(gn.hitch?.team === 'dually' && spec(gn.hitch.wagon).hitchAs === 'goose_rig', 'so does the gooseneck');
check(Math.abs(bp.trailer!.hitch! - (dually.length / 2 + 0.15)) < 0.05, 'bumper-pull: on the ball just behind the back bumper');
check(Math.abs(gn.trailer!.hitch! - 0.31 * dually.length) < 0.05, 'gooseneck: on the ball over the rear axle');
check(bp.trailer!.stalls === 2 && gn.trailer!.stalls === 3, 'two stalls and three');
check(VEHICLES.indexOf(dually) > vehicleIndex('trawler'), 'the dually comes after every older vehicle (saved garages keep their indices)');

const room = new Room('HORSETRAILERS', RULES.citySeed);
room.stop();
const pl = room.join('Rider', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const DT = 1 / 30;
const mine = 'player:' + pl.ownerKey;

// A long straight local street, eastbound.
const n = w.city.nodes.filter((k) => k.segs.length === 4 && k.wv < 14 && k.wh < 14)[0];
const x0 = n.x - 60, y0 = n.y + LANE_W / 2;
const truck = spawnVehicle(w, vehicleIndex('dually'), x0, y0, 0);
w.registry.registerSpawn(truck, mine);
truck.owner = pl.id;
const trailer = spawnVehicle(w, vehicleIndex('horse_rig_trailer'), x0 - bp.trailer!.hitch! - bp.trailer!.length / 2 - 0.5, y0, 0);
w.registry.registerSpawn(trailer, mine);
seatPed(w, me, truck, 0);

toggleHitch(w, pl, truck);
check(truck.spec.id === 'horse_rig' && !w.vehicles.has(trailer.id), 'backed up to it, the Hitch key couples it on');
const drive = (secs: number, throttle: number, steer: number) => {
  for (let t = 0; t < secs * 30; t++) {
    stepVehicle(truck.body, truck.spec, { throttle, steer, handbrake: false, up: false, down: false } as never, DT, w.statics, true);
    updateTrailers(w, DT);
  }
};
drive(3, 1, 0);
const c = trailerCentre(truck.body, truck.spec, truck.trailer);
check(truck.body.x > x0 + 5 && c.x < truck.body.x - 4, `it follows (truck ${(truck.body.x - x0).toFixed(1)} m on, trailer ${(truck.body.x - c.x).toFixed(1)} m behind)`);
drive(1.2, 0.6, 1);
const swing = Math.abs(wrapAngle(truck.trailer - truck.body.angle));
check(swing > 0.05, `and swings out behind it through a turn (${(swing * 57.3).toFixed(0)}°)`);

// Backing with the wheel held over: it folds up against the cab and jams (back on the open street,
// clear of the yard walls the turn ended by).
drive(1, 0, 0);
Object.assign(truck.body, { x: x0 + 10, y: y0, angle: 0, vx: 0, vy: 0, av: 0 });
truck.trailer = truck.body.angle;
const hp0 = truck.hp;
let jammed = false;
for (let t = 0; t < 12 * 30 && !jammed; t++) {
  stepVehicle(truck.body, truck.spec, { throttle: -1, steer: 1, handbrake: false, up: false, down: false } as never, DT, w.statics, true);
  updateTrailers(w, DT);
  jammed = !!truck.jackknifed;
}
const fold = Math.abs(wrapAngle(truck.trailer - truck.body.angle));
check(jammed && fold >= trailerFold(truck.spec) - 0.03, `backed carelessly it jack-knifes (${(fold * 57.3).toFixed(0)}°)`);
check(truck.hp < hp0, 'and dents the cab');
// Pulled forward down the street (the whole folded rig turned back along it), it straightens out.
truck.trailer = wrapAngle(truck.trailer - truck.body.angle);
Object.assign(truck.body, { x: x0 + 10, y: y0, angle: 0, vx: 0, vy: 0, av: 0 });
drive(4, 1, 0);
check(Math.abs(wrapAngle(truck.trailer - truck.body.angle)) < 0.3 && !truck.jackknifed, 'pulling forward straightens it out');

// Unhitch: the trailer stands on its own, the truck's a dually again.
truck.body.vx = 0; truck.body.vy = 0; truck.body.av = 0;
toggleHitch(w, pl, truck);
const standing = [...w.vehicles.values()].find((v) => v.spec.id === 'horse_rig_trailer');
check(truck.spec.id === 'dually' && !!standing, 'the Hitch key, stopped, leaves it standing');
const tvin = standing && w.registry.get(standing)?.vin;
check(!!tvin && tvin === w.registry.get(trailer)?.vin, 'the same trailer (its VIN kept)');

// Horses: yours walks up the ramp; the trailer takes two.
const ramp = (v: typeof standing) => ({ x: v!.body.x - Math.cos(v!.body.angle) * (v!.spec.length / 2 + 0.8), y: v!.body.y - Math.sin(v!.body.angle) * (v!.spec.length / 2 + 0.8) });
const horseAt = (owner: string | undefined) => {
  const r = ramp(standing);
  const h = spawnVehicle(w, vehicleIndex('quarter_horse'), r.x - 1, r.y, 0);
  if (owner) w.registry.registerSpawn(h, owner);
  return h;
};
const ride = (h: ReturnType<typeof horseAt>) => { if (me.vehicle) { const v = w.vehicles.get(me.vehicle)!; v.seats[0] = 0; me.vehicle = 0; me.seat = -1; } seatPed(w, me, h, 0); };
const stranger = horseAt('house:1');
ride(stranger);
toggleHitch(w, pl, stranger);
check(w.vehicles.has(stranger.id), 'a horse that isn\'t yours stays out');
const h1 = horseAt(mine), h2 = horseAt(mine), h3 = horseAt(mine);
for (const h of [h1, h2]) { ride(h); toggleHitch(w, pl, h); }
check(!w.vehicles.has(h1.id) && !w.vehicles.has(h2.id) && !me.vehicle, 'your horses walk up the ramp and you\'re on foot');
check(w.registry.boxed(tvin!).length === 2, 'two horses ride in it');
ride(h3); toggleHitch(w, pl, h3);
check(w.vehicles.has(h3.id), 'a third doesn\'t fit');

// Towed off somewhere else, they come down the ramp to your whistle there.
const truck2 = truck;
me.vehicle && (w.vehicles.get(me.vehicle)!.seats[0] = 0, me.vehicle = 0, me.seat = -1);
seatPed(w, me, truck2, 0);
const sa = standing!.body.angle, reach = bp.trailer!.hitch! + bp.trailer!.length / 2;
Object.assign(truck2.body, { x: standing!.body.x + Math.cos(sa) * reach, y: standing!.body.y + Math.sin(sa) * reach, angle: sa });
toggleHitch(w, pl, truck2);
check(truck2.spec.id === 'horse_rig', 'hitched up again');
drive(6, 1, 0.3);
const moved = Math.hypot(truck2.body.x - standing!.body.x, truck2.body.y - standing!.body.y);
check(w.registry.boxed(tvin!).length === 2, `the horses ride along (${moved.toFixed(0)} m)`);
truck2.body.vx = 0; truck2.body.vy = 0;
w.vehicles.get(me.vehicle)!.seats[0] = 0; me.vehicle = 0; me.seat = -1;
const tc = trailerCentre(truck2.body, truck2.spec, truck2.trailer);
Object.assign(me.body, { x: tc.x, y: tc.y + 4 });
pl.mount = 0; pl.callT = 0;
callMount(w, pl);
const out = w.vehicles.get(pl.mount);
const back = { x: tc.x - Math.cos(truck2.trailer) * (bp.trailer!.length / 2 + 0.8), y: tc.y - Math.sin(truck2.trailer) * (bp.trailer!.length / 2 + 0.8) };
check(!!out && out.spec.comesWhenCalled === true && Math.hypot(out.body.x - back.x, out.body.y - back.y) < 0.5, 'whistle: one comes down the ramp, where the trailer is now');
check(!!out && out.calledBy === pl.id, 'and on to you');
check(w.registry.boxed(tvin!).length === 1, 'the other stays in');

// The gooseneck couples over the rear axle the same way.
for (const v of [...w.vehicles.values()]) if (v !== truck2 && Math.hypot(v.body.x - (n.x + 30), v.body.y - y0) < 20) w.vehicles.delete(v.id);
const truck3 = spawnVehicle(w, vehicleIndex('dually'), n.x + 40, y0, 0);
w.registry.registerSpawn(truck3, mine);
const goose = spawnVehicle(w, vehicleIndex('goose_rig_trailer'), truck3.body.x - gn.trailer!.hitch! - gn.trailer!.length / 2 - 0.4, truck3.body.y, 0);
w.registry.registerSpawn(goose, mine);
w.vehicles.get(me.vehicle)?.seats.fill(0); me.vehicle = 0; me.seat = -1;
seatPed(w, me, truck3, 0);
toggleHitch(w, pl, truck3);
check(truck3.spec.id === 'goose_rig', 'a dually hitches a gooseneck');

console.log(failures ? `\n${failures} FAILED` : '\nall ok');
process.exit(failures ? 1 : 0);
