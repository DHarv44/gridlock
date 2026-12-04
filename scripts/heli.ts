// Headless check of helicopters: cruising speed, setting down on a roof (the drawn one: a tower's
// shaft, not its podium), getting out onto the roof (the parapet holds you), in at its roof door and
// down the stairs, back up and out of it (and the elevator's Roof stop), and back in to fly away.
// `npx tsx scripts/heli.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/heli';
const { Room } = await import('../src/server/room');
const { RULES, vehicleIndex } = await import('../src/shared/packs');
const { BTN } = await import('../src/shared/protocol');
const { spawnVehicle, seatPed } = await import('../src/server/game/factory');
const { massesFor } = await import('../src/shared/world/massing');
const { floorOf } = await import('../src/shared/world/levels');
const { roofDoors } = await import('../src/shared/world/roofDoors');
const { onRoof } = await import('../src/shared/sim/roofWalk');
const { stairwellOn } = await import('../src/shared/world/stairs');
type Vehicle = import('../src/server/game/entities').Vehicle;

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('HELI', RULES.citySeed);
room.stop();
const joined = room.join('Pilot', { send: () => {}, close: () => {} });
if (typeof joined === 'string') throw new Error(joined);
const pl = joined;
room.stop();
const w = room.world;
const me = w.peds.get(pl.pid)!;
const city = w.city;

/** Ticks with the given buttons held (and throttle), keeping the pilot alive. Input goes through the
 *  queue like a client's: [seq, mx, my, throttle, steer, aim, buttons, weapon wish]. */
let seq = 1;
function fly(seconds: number, btn: number, throttle = 0): void {
  for (let t = 0; t < Math.max(1, Math.round(seconds * 30)); t++) {
    me.hp = me.spec.hp; pl.bustT = 0; pl.heat = 0; pl.wanted = 0;
    pl.queue.push([seq++, 0, 0, throttle, 0, 0, btn, pl.last[7]]);
    room.tick();
  }
}
function press(btn: number): void { fly(1 / 30, btn); fly(0.2, 0); }
function board(x: number, y: number, alt: number): Vehicle {
  if (me.vehicle) { const v = w.vehicles.get(me.vehicle); if (v) w.vehicles.delete(v.id); me.vehicle = 0; }
  const v = spawnVehicle(w, vehicleIndex('heli_police'), x, y, 0);
  v.body.alt = alt;
  seatPed(w, me, v, 0);
  return v;
}

// 1. Cruising speed: a good deal faster than the old ~16 m/s.
const open = city.nodes.find((n) => n.segs.length === 4)!;
let h = board(open.x, open.y, 40);
fly(8, 0, 1);
const sp = Math.hypot(h.body.vx, h.body.vy);
check(sp > 22, `cruises at ${sp.toFixed(1)} m/s (${Math.round(sp * 3.6)} km/h)`);

/** Walks toward a point for up to `seconds` (input through the queue, as a client's). */
type Pt = { x: number; y: number };
/** Walks toward `to`, stopping there or on going through a door onto another floor. */
function walkTo(to: Pt, seconds: number): void {
  const f0 = floorOf(me.body.x);
  for (let t = 0; t < seconds * 30; t++) {
    const dx = to.x - me.body.x, dy = to.y - me.body.y, d = Math.hypot(dx, dy);
    if (d < 0.25 || floorOf(me.body.x) !== f0) return;
    me.hp = me.spec.hp; pl.bustT = 0; pl.heat = 0; pl.wanted = 0;
    pl.queue.push([seq++, dx / d, dy / d, 0, 0, 0, 0, pl.last[7]]);
    room.tick();
  }
}
const onRoofAt = (h: number) => !me.vehicle && Math.abs(me.body.alt - h) < 0.05 && floorOf(me.body.x) === 0 && w.statics.floorAt(me.body.x, me.body.y) >= h - 0.3;

// 2. A building whose stairs go up to a roof door: set down beside the housing, step out onto the
// roof, the parapet holds, in at the door and down the stairs to the street; back up and away.
const doors = roofDoors(city);
check(doors.length > 0, `roof doors over stairwells: ${doors.length}`);
/** A spot on a door's roof well clear of the housing, the edge and any taller block, to set down on. */
function padOn(d: (typeof doors)[number]): Pt | null {
  const r = massesFor(city.buildings[d.bi], city.seed, d.bi).find((m) => m.h === d.h)!.r;
  for (let gx = r.x0 + 5; gx <= r.x1 - 5; gx += 1) for (let gy = r.y0 + 5; gy <= r.y1 - 5; gy += 1) {
    const clear = gx < d.house.x0 - 6 || gx > d.house.x1 + 6 || gy < d.house.y0 - 6 || gy > d.house.y1 + 6;
    if (clear && w.statics.floorAt(gx, gy, 4.5) === d.h && w.statics.floorAt(gx, gy, -6) === d.h) return { x: gx, y: gy };
  }
  return null;
}
// The tallest building with room to land by its roof door.
const landable = doors.filter((d) => padOn(d)).sort((a, b) => city.interiors[b.k].floors.length - city.interiors[a.k].floors.length);
check(landable.length > 0, `room to set down by ${landable.length} of them`);
const d = landable[0], pad = padOn(d);
const tower = city.interiors[d.k], n = tower.floors.length;
const top = massesFor(city.buildings[d.bi], city.seed, d.bi).find((m) => m.h === d.h)!;
h = board(pad!.x, pad!.y, d.h + 15);
fly(4, BTN.down);
check(Math.abs(h.body.alt - d.h) < 0.05, `sets down on the roof at ${d.h.toFixed(1)} m (alt ${h.body.alt.toFixed(2)})`);
fly(1, 0);
check(Math.abs(h.body.alt - d.h) < 0.05 && Math.hypot(h.body.vx, h.body.vy) < 0.5, 'stays parked on the roof');
press(BTN.enter);
check(onRoofAt(d.h), `getting out: out onto the roof beside it (alt ${me.body.alt.toFixed(1)})`);
// Toward the edge and over it: the parapet holds you.
const edge = { x: me.body.x + (me.body.x - (top.r.x0 + top.r.x1) / 2 >= 0 ? 60 : -60), y: me.body.y };
walkTo(edge, 6);
check(onRoofAt(d.h), `the parapet holds (${me.body.x.toFixed(1)}, alt ${me.body.alt.toFixed(1)})`);
// The housing's walls are solid up here (away from its door).
const hc = { x: (d.house.x0 + d.house.x1) / 2, y: (d.house.y0 + d.house.y1) / 2 };
walkTo({ x: hc.x - d.out.x * 6 + d.out.y * 0.01, y: hc.y - d.out.y * 6 }, 12);
walkTo(hc, 3);
const inHouse = me.body.x > d.house.x0 && me.body.x < d.house.x1 && me.body.y > d.house.y0 && me.body.y < d.house.y1;
check(onRoofAt(d.h) && !inHouse, "the stair housing's back wall holds");
// Round to its door (out to one side of the housing first) and in: onto the top floor's landing.
const side = { x: -d.out.y, y: d.out.x }, wide = Math.max(d.house.x1 - d.house.x0, d.house.y1 - d.house.y0) + 2;
const sideOk = onRoof(w.statics, hc.x + side.x * wide, hc.y + side.y * wide, d.h) ? 1 : -1;
walkTo({ x: hc.x - d.out.x * 6 + side.x * wide * sideOk, y: hc.y - d.out.y * 6 + side.y * wide * sideOk }, 8);
walkTo({ x: d.step.x + d.out.x * 3 + side.x * wide * sideOk, y: d.step.y + d.out.y * 3 + side.y * wide * sideOk }, 8);
walkTo({ x: d.step.x + d.out.x * 3, y: d.step.y + d.out.y * 3 }, 12);
walkTo(d.step, 4);
walkTo({ x: d.door.x - d.out.x, y: d.door.y - d.out.y }, 2);
check(floorOf(me.body.x) === n && me.body.alt === 0 && w.stairs.at(me.body.x, me.body.y)?.s.f === n, `in at the roof door: the top floor's stairwell (floor ${floorOf(me.body.x)} of ${n})`);
if (floorOf(me.body.x) !== n) console.log('  at', me.body.x.toFixed(2), me.body.y.toFixed(2), 'door', d.door, 'step', d.step, 'house', d.house);
// Down the stairs, a floor at a time, to the lobby: on each flight down's half-landing, round the end
// of the wall onto the flight below (world/stairs.ts crossLanding).
const mid = (r: { x0: number; y0: number; x1: number; y1: number }): Pt => ({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 });
for (let f = n; f > 0; f--) {
  const fl = stairwellOn(tower, f)!.flight, at = (k: number) => ({ x: fl.mid.x + fl.dir.x * 0.45 + fl.across.x * k, y: fl.mid.y + fl.dir.y * 0.45 + fl.across.y * k });
  me.body.x = at(0.5).x; me.body.y = at(0.5).y;
  for (let t = 0; t < 30 && floorOf(me.body.x) === f; t++) {
    const to = at(-0.5), dx = to.x - me.body.x, dy = to.y - me.body.y, dd = Math.hypot(dx, dy) || 1;
    pl.queue.push([seq++, dx / dd, dy / dd, 0, 0, 0, 0, pl.last[7]]);
    room.tick();
  }
}
check(floorOf(me.body.x) === 0 && me.body.alt === 0 && w.stairs.at(me.body.x, me.body.y)?.s === tower.stairs, 'down the stairs to the lobby');
// Back up the top flight: out of the roof door, onto the roof.
const topS = stairwellOn(tower, n)!;
me.body.x = mid(topS.up).x; me.body.y = mid(topS.up).y; fly(1 / 30, 0);
check(onRoofAt(d.h) && Math.hypot(me.body.x - d.step.x, me.body.y - d.step.y) < 0.5, 'up the top flight: out of the roof door');
walkTo({ x: d.step.x + d.out.x * 1.5, y: d.step.y + d.out.y * 1.5 }, 2);
check(onRoofAt(d.h), "stepping out of the door doesn't send you back in");
// The elevator's Roof stop comes out of the same door.
if (tower.lift) {
  const fl = tower.floors[n - 1];
  me.body.x = fl.lift.x; me.body.y = fl.lift.y; me.body.alt = 0;
  const err = room.econ.buy(pl, 'floor', 'roof', d.k);
  check(err === null && onRoofAt(d.h), `the elevator's Roof stop: out of the roof door (${err ?? 'ok'})`);
}
// Back to the helicopter and in: out from the housing's door first, then across the roof to it.
walkTo({ x: d.step.x + d.out.x * 3, y: d.step.y + d.out.y * 3 }, 4);
walkTo({ x: h.body.x + 3.5, y: h.body.y }, 20);
press(BTN.enter);
if (me.vehicle !== h.id) console.log('  me', me.body.x.toFixed(1), me.body.y.toFixed(1), me.body.alt.toFixed(1), 'heli', h.body.x.toFixed(1), h.body.y.toFixed(1), h.body.alt.toFixed(1), 'house', d.house);
check(me.vehicle === h.id, 'back into the helicopter from the roof');
fly(3, BTN.up);
check(h.body.alt > d.h + 10, `and it takes off again (alt ${h.body.alt.toFixed(1)})`);

// 3. A plain building: set down, step out onto the roof, walk about, get back in.
const walkIn = new Set(city.interiors.map((i) => i.building));
const bi = city.buildings.findIndex((b, k) => !walkIn.has(k) && b.kind === 'block' && b.h > 10 && b.rect.x1 - b.rect.x0 > 14 && b.rect.y1 - b.rect.y0 > 14);
const plain = massesFor(city.buildings[bi], city.seed, bi).reduce((a, m) => (m.h > a.h ? m : a));
h = board((plain.r.x0 + plain.r.x1) / 2, (plain.r.y0 + plain.r.y1) / 2, plain.h + 12);
fly(4, BTN.down);
check(Math.abs(h.body.alt - plain.h) < 0.05, `lands on a plain roof too (${plain.h.toFixed(1)} m)`);
press(BTN.enter);
check(onRoofAt(plain.h), 'and you can get out onto it');
walkTo({ x: me.body.x, y: me.body.y + 80 }, 4);
check(onRoofAt(plain.h), 'held on that roof as well');
walkTo({ x: h.body.x, y: h.body.y + 3 }, 10);
press(BTN.enter);
check(me.vehicle === h.id, 'and back in');

console.log(failures ? `${failures} check(s) failed` : 'all heli checks passed');
process.exit(failures ? 1 : 0);
