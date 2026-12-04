// Headless check of upper floors (F3): office towers and apartment blocks have floors above the
// lobby, the elevator takes you up and back down, each floor's walls hold, and someone chasing you
// upstairs walks to the elevator and comes up after you. `npx tsx scripts/floors.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/floors';
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { stepFoot } = await import('../src/shared/sim/physics');
const { floorOf, groundOf } = await import('../src/shared/world/levels');
const { route } = await import('../src/server/game/systems/lifts');
const { spawnPed } = await import('../src/server/game/factory');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

const room = new Room('FLRS', RULES.citySeed);
room.stop();
const pl = room.join('Climber', { send: () => {}, close: () => {} });
if (typeof pl === 'string') throw new Error(pl);
room.stop();
const w = room.world, city = w.city, statics = w.statics;
const me = w.peds.get(pl.pid)!;

const tall = city.interiors.map((i, k) => ({ i, k })).filter(({ i }) => i.lift);
const towers = tall.filter(({ i }) => i.layout === 'tower'), flats = tall.filter(({ i }) => i.layout === 'apartments');
check(towers.length > 0 && flats.length > 0, `towers ${towers.length}, apartment blocks ${flats.length}`);
check(tall.every(({ i }) => i.floors.length >= 1), 'each has at least one upper floor');

// Every floor lies over its own building and is walled in on all four sides.
const inRect = (p: { x: number; y: number }, r: { x0: number; y0: number; x1: number; y1: number }, m = 0.01) =>
  p.x > r.x0 - m && p.x < r.x1 + m && p.y > r.y0 - m && p.y < r.y1 + m;
let over = 0, walled = 0, floors = 0;
for (const { i } of tall) {
  for (const fl of i.floors) {
    floors++;
    const a = groundOf(fl.rect.x0, fl.rect.y0), b = groundOf(fl.rect.x1, fl.rect.y1);
    if (a.f === fl.f && inRect(a, i.room, 0.5) && inRect(b, i.room, 0.5)) over++;
    const m = { x: (fl.rect.x0 + fl.rect.x1) / 2, y: (fl.rect.y0 + fl.rect.y1) / 2 };
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([x, y]) => statics.raycast(m.x, m.y, m.x + x * 40, m.y + y * 40, 1.0))) walled++;
  }
}
check(over === floors, `floors sit over their buildings (${over}/${floors})`);
check(walled === floors, `floors walled in (${walled}/${floors})`);

/** Walks a person body from a to b in small steps; returns where they end up. */
function walk(from: { x: number; y: number }, to: { x: number; y: number }, seconds = 10): { x: number; y: number } {
  const b = { x: from.x, y: from.y, angle: 0, vx: 0, vy: 0, av: 0, alt: 0 };
  for (let t = 0; t < seconds * 30; t++) {
    const dx = to.x - b.x, dy = to.y - b.y, d = Math.hypot(dx, dy);
    if (d < 0.3) break;
    stepFoot(b, { mx: dx / d, my: dy / d, throttle: 0, steer: 0, handbrake: false, sprint: false, aimAngle: null } as never, 4, 1 / 30, statics);
  }
  return { x: b.x, y: b.y };
}

// The tallest tower: from its lobby elevator up to the top floor and back.
const { i: tw, k } = towers.reduce((a, b) => (b.i.floors.length > a.i.floors.length ? b : a));
const top = tw.floors.length;
me.body.x = tw.place.x; me.body.y = tw.place.y;
check(room.econ.buy(pl, 'floor', String(top), k) !== null, 'the elevator needs you standing at it');
me.body.x = tw.lift!.x; me.body.y = tw.lift!.y;
check(room.econ.buy(pl, 'floor', String(top), k) === null && floorOf(me.body.x) === top, `ride the elevator to floor ${top}`);
// Walking down the corridor upstairs stays on the floor (the shell holds).
const fl = tw.floors[top - 1];
const end = walk(me.body, { x: (fl.rect.x0 + fl.rect.x1) / 2, y: (fl.rect.y0 + fl.rect.y1) / 2 });
check(inRect(end, fl.rect) && floorOf(end.x) === top, 'walk around upstairs');
const out = walk(end, { x: end.x + 60, y: end.y });
check(inRect(out, fl.rect), 'the walls keep you on the floor');
check(room.econ.buy(pl, 'floor', String(top + 1), k) !== null, 'no floor above the top');
me.body.x = fl.lift.x; me.body.y = fl.lift.y;
check(room.econ.buy(pl, 'floor', '0', k) === null && floorOf(me.body.x) === 0 && Math.hypot(me.body.x - tw.lift!.x, me.body.y - tw.lift!.y) < 0.1, 'ride back down to the lobby');

// The world keeps running around you upstairs (traffic and peds spawn around the building, not the strip).
me.body.x = fl.lift.x; me.body.y = fl.lift.y;
for (let t = 0; t < 30 * 4; t++) room.tick();
const g = groundOf(me.body.x, me.body.y);
const nearby = [...w.peds.values()].filter((p) => !p.player && Math.hypot(w.pedPos(p).x - g.x, w.pedPos(p).y - g.y) < 120).length;
check(nearby > 0, `street life around the building while upstairs (${nearby} peds)`);

// Someone chasing you upstairs: to the door, then the elevator, then up.
// Out on the sidewalk in front of the door (away from the building's middle).
const bc = w.city.buildings[tw.building].rect, bx = (bc.x0 + bc.x1) / 2, by = (bc.y0 + bc.y1) / 2;
const od = Math.hypot(tw.place.x - bx, tw.place.y - by) || 1;
const chaser = spawnPed(w, 0, tw.place.x + ((tw.place.x - bx) / od) * 5, tw.place.y + ((tw.place.y - by) / od) * 5);
const target = fl.lift;
const v1 = route(w, chaser, target.x, target.y);
check(!!v1 && Math.hypot(v1.x - tw.place.x, v1.y - tw.place.y) < 3, 'a chaser outside heads for the door');
chaser.body.x = tw.lift!.x + 0.5; chaser.body.y = tw.lift!.y;
route(w, chaser, target.x, target.y);
check(floorOf(chaser.body.x) === top, 'a chaser at the elevator comes up after you');

// Stairwells: walk in from the corridor, up the stairs a floor at a time to the top, find the roof
// door shut with no helicopter up there, and back down to the lobby. The walls hold, and arriving
// on a landing doesn't send you straight back.
const { stairwellOn } = await import('../src/shared/world/stairs');
const { climbStairs } = await import('../src/server/game/systems/lifts');
const withStairs = tall.filter(({ i }) => i.stairs && i.floors.every((fl) => fl.stairs));
check(withStairs.length >= tall.length * 0.6, `stairwells in ${withStairs.length} of ${tall.length} buildings`);
if (process.env.DEBUG) for (const { i } of tall) if (!i.stairs) console.log('  no stairwell:', i.layout, `room ${(i.room.x1 - i.room.x0).toFixed(1)} x ${(i.room.y1 - i.room.y0).toFixed(1)}`);
check(tall.every(({ i }) => i.stairs || i.elevator), 'a building without a stairwell keeps a floor menu');
check(tall.every(({ i }) => i.layout !== 'tower' || i.elevator), 'towers keep their elevator');
type Pt = { x: number; y: number };
const mid = (r: { x0: number; y0: number; x1: number; y1: number }): Pt => ({ x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2 });
const add = (a: Pt, b: Pt, k = 1): Pt => ({ x: a.x + b.x * k, y: a.y + b.y * k });
const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
const place = (p: Pt) => { me.body.x = p.x; me.body.y = p.y; me.body.vx = 0; me.body.vy = 0; me.body.alt = 0; };
const { roofDoors } = await import('../src/shared/world/roofDoors');
const { FLOOR_H, LEVEL_BAND } = await import('../src/shared/world/levels');
type Well = NonNullable<ReturnType<typeof stairwellOn>>;
/** The way up from stairwell s's floor to the next (or, `up` false, down from the next to it), as
 *  points over the map: the foot of the flight, its half-landing, around to the other flight's, its
 *  top, the landing. */
function flightPath(s: Well, up: boolean): Pt[] {
  const fl = s.flight, lane = (r: typeof fl.u) => dot({ x: mid(r).x - fl.mid.x, y: mid(r).y - fl.mid.y }, fl.across);
  const P = (along: number, l: number): Pt => groundOf(fl.foot.x + fl.dir.x * along + fl.across.x * l, fl.foot.y + fl.dir.y * along + fl.across.y * l);
  const [a, b] = up ? [lane(fl.u), lane(fl.w)] : [lane(fl.w), lane(fl.u)];
  return [P(-0.4, a), P(fl.run + 0.45, a), P(fl.run + 0.45, b), P(-0.4, b), groundOf(s.landing.x, s.landing.y)];
}
/** Walks through points over the map on whatever floor you're on; the biggest step in height. */
function stroll(from: Pt, pts: Pt[]): Pt & { jump: number } {
  const b = { x: from.x, y: from.y, angle: 0, vx: 0, vy: 0, av: 0, alt: 0 };
  const height = () => floorOf(b.x) * FLOOR_H + w.stairs.liftAt(b.x, b.y);
  let jump = 0, last = height();
  for (const p of pts) {
    for (let t = 0; t < 6 * 30; t++) {
      const tx = p.x + floorOf(b.x) * LEVEL_BAND, dx = tx - b.x, dy = p.y - b.y, d = Math.hypot(dx, dy);
      if (d < 0.25) break;
      stepFoot(b, { mx: dx / d, my: dy / d, throttle: 0, steer: 0, handbrake: false, sprint: false, aimAngle: null } as never, 4, 1 / 30, statics);
      const h = height();
      jump = Math.max(jump, Math.abs(h - last));
      last = h;
    }
  }
  return { x: b.x, y: b.y, jump };
}
for (const pick of [withStairs.find(({ i }) => i.layout === 'tower'), withStairs.find(({ i }) => i.layout === 'apartments')]) {
  if (!pick) { check(false, 'a tower and an apartment block with stairwells'); continue; }
  const { i } = pick, n = i.floors.length, name = i.layout === 'tower' ? 'tower' : 'apartment block';
  let climbed = 0, walls = true, settled = true, doors = 0, descended = 0, worst = 0;
  for (let f = 0; f <= n; f++) {
    const s = stairwellOn(i, f)!;
    // Across the stairwell toward the corridor (out of its door).
    const ax = s.out;
    // From the corridor outside the door, through it onto the landing.
    const corridor = add(s.landing, ax, 2.6);
    const inside = walk(corridor, s.landing, 6);
    if (w.stairs.at(inside.x, inside.y)?.s === s) doors++;
    // The far wall holds.
    const far = walk(s.landing, add(s.landing, ax, -6), 3);
    if (w.stairs.at(far.x, far.y)?.s !== s) walls = false;
    if (f === n) continue;
    // Up the flight, around the half-landing and up the other flight to the next floor's landing,
    // the height under you never jumping more than a step.
    const up = flightPath(s, true);
    const top2 = stroll(s.landing, up);
    worst = Math.max(worst, top2.jump);
    if (floorOf(top2.x) === f + 1 && Math.hypot(top2.x - stairwellOn(i, f + 1)!.landing.x, top2.y - stairwellOn(i, f + 1)!.landing.y) < 0.6) climbed++;
    place(top2);
    for (let t = 0; t < 10; t++) room.tick();
    if (floorOf(me.body.x) !== f + 1) settled = false;
    // And back down the same way.
    const back = stroll(stairwellOn(i, f + 1)!.landing, flightPath(s, false));
    worst = Math.max(worst, back.jump);
    if (floorOf(back.x) === f) descended++;
  }
  check(doors === n + 1, `${name}: in through the stairwell door on every floor (${doors}/${n + 1})`);
  check(walls, `${name}: the stairwell's walls hold`);
  check(climbed === n, `${name}: up the stairs floor by floor to the top (${climbed}/${n})`);
  check(descended === n, `${name}: down the stairs floor by floor (${descended}/${n})`);
  check(worst < 0.2, `${name}: the climb never jumps more than a step (worst ${worst.toFixed(2)} m)`);
  check(settled, `${name}: arriving on a landing doesn't send you back`);
  // The top floor's flight up comes out on the roof, where there's a roof door (world/roofDoors.ts;
  // scripts/heli.ts walks it); shut, with no helicopter there, where there isn't.
  const topS = stairwellOn(i, n)!;
  place(mid(topS.up));
  climbStairs(w, pl, me);
  const door = roofDoors(city).find((d) => d.k === pick.k);
  check(door ? floorOf(me.body.x) === 0 && Math.abs(me.body.alt - door.h) < 0.05 : floorOf(me.body.x) === n && !me.vehicle,
    `${name}: ${door ? 'out of the roof door onto the roof' : 'the roof door is shut with no helicopter up there'}`);
  // The lobby's stairwell is reachable from the front door.
  const lobby = walk(walk({ x: i.place.x, y: i.place.y }, add(i.stairs!.landing, i.stairs!.out, 2.6), 12), i.stairs!.landing, 6);
  check(w.stairs.at(lobby.x, lobby.y)?.s === i.stairs, `${name}: from the street door to the lobby stairwell`);
}

console.log(failures ? `${failures} check(s) failed` : 'all floor checks passed');
process.exit(failures ? 1 : 0);
