// Focused regressions for race passing and braking. No changes to collision/damage rules.
import assert from 'node:assert/strict';
import { raceTraffic } from '../src/server/game/systems/raceTraffic';
import { raceControls } from '../src/server/game/systems/raceDriver';
import { emptyControls, stepVehicle, type Body } from '../src/shared/sim/physics';
import { VEHICLES } from '../src/shared/packs';
import { boxesOverlap } from '../src/shared/sim/dynamic';
import type { StaticWorld } from '../src/shared/world/collision';
import { Races } from '../src/server/game/systems/races';
import { Rng } from '../src/shared/rng';
import type { Car } from '../src/server/game/systems/raceGrid';
import type { Vehicle } from '../src/server/game/entities';
import type { World } from '../src/server/game/world';

// A long straight section, with endpoints far outside the projection's search window.
const pts: [number, number][] = Array.from({ length: 200 }, (_, i) => [i * 4, 0]);
const at = 100, widest = 8;
const spec = { width: 2, length: 4.5, brake: 16 };
const body = (x: number, y = 0, vx = 20): Body => ({ x, y, vx, vy: 0, angle: 0, av: 0, alt: 0 });
const other = (x: number, y = 0, vx = 0) => ({ body: body(x, y, vx), width: 2, length: 4.5 });
const drive = (b: Body, wanted: number, others: ReturnType<typeof other>[]) => raceTraffic(b, spec, pts, at, wanted, others, widest);

assert.deepEqual(drive(body(400), 0, []), { lane: 0, speed: Infinity });
const stopped = other(438);
const first = drive(body(400, 0, 25), 0, [stopped]);
assert.ok(first.speed < 25, 'brake for a stopped car while still in its lane');
let lane = first.lane;
for (let i = 0; i < 60; i++) {
  const next = drive(body(400, 0, 25), lane, [stopped]);
  assert.equal(next.lane, lane, 'an unchanged scene must not accumulate lane changes each tick');
  lane = next.lane;
}
assert.ok(Math.abs(lane) >= 3 && Math.abs(lane) <= widest, 'choose a passing lane with room for both cars');
assert.equal(drive(body(400, lane, 25), lane, [stopped]).speed, Infinity, 'resume race speed only after actually clearing the obstacle laterally');
const boxed = drive(body(400), 0, [other(416), other(400, -4, 20), other(400, 4, 20)]);
assert.equal(boxed.lane, 0, 'do not merge through a car alongside on either side');
assert.ok(boxed.speed < 20, 'brake behind the leader when both passing sides are occupied');
assert.equal(drive(body(400), 0, [other(380, 0, 10)]).speed, Infinity, 'a trailing car does not brake the leader');
const edge = drive(body(400, 7, 25), 7, [other(438, 7)]);
assert.ok(edge.lane < 7 && Math.abs(edge.lane) <= widest, 'pass toward the track, never through its outer boundary');

// The start/finish seam and a bend: the leader is ahead on the course, not off to the side.
const circle: [number, number][] = Array.from({ length: 160 }, (_, i) => [100 * Math.cos(i * Math.PI * 2 / 160), 100 * Math.sin(i * Math.PI * 2 / 160)]);
const point = (i: number, speed: number): Body => {
  const a = i * Math.PI * 2 / 160;
  return { ...body(circle[i][0], circle[i][1], -Math.sin(a) * speed), vy: Math.cos(a) * speed, angle: a + Math.PI / 2 };
};
const onBend = raceTraffic(point(157, 25), spec, circle, 157, 0, [{ body: point(4, 0), width: 2, length: 4.5 }], widest);
assert.ok(onBend.speed < 25, 'brake for a car ahead through the wrapped start/finish line on a bend');

const car = VEHICLES.find((v) => v.movement === 'wheels' && v.maxSpeed > 30);
assert.ok(car, 'test vehicle exists');
const ctl = emptyControls(), speeds = new Float32Array(pts.length).fill(car.maxSpeed);
raceControls(body(400), car, ctl, pts, speeds, at, 0, 1, 0, 5);
assert.ok(ctl.throttle < 0, 'the traffic speed ceiling reaches the actual brake control');
console.log('PASS stable passing lanes, blocked merges, traffic braking, track edges and wrapped bends');

// Exercise the complete driver (including its existing backing-out recovery) from a tight queue.
// No obstacles are ghosted: check the actual moving footprint throughout the maneuver.
{
  const open = { resolveObb: () => null, gradeAt: () => 0, cliff: () => null, bankAt: () => 0 } as unknown as StaticWorld;
  const me = body(392, 0, 0), ahead = other(400), controls = emptyControls();
  const v = { body: me, ctl: controls, spec: car } as Vehicle;
  const obstacle = { body: ahead.body, spec: { ...car, width: ahead.width, length: ahead.length } } as Vehicle;
  const fieldCar = { veh: 1, lane: 0, laneT: 3, pace: 1, stuck: 0, rev: 0, speeds, t: { i: 98 } } as Car;
  const field = { pts, cars: [fieldCar, { veh: 2 } as Car], view: { site: 0, course: 0 } };
  const driver = new Races({ statics: open, rng: new Rng(1), vehicles: new Map([[1, v], [2, obstacle]]),
    city: { circuits: [{ courses: [{ width: 2 * (widest + 2.5) }] }] } } as unknown as World);
  const tick = (driver as unknown as { drive(c: Car, v: Vehicle, r: typeof field, dt: number): void });
  for (let step = 0; step < 30 * 15 && me.x < 408; step++) {
    fieldCar.t.i = Math.round(me.x / 4);
    tick.drive(fieldCar, v, field, 1 / 30);
    stepVehicle(me, car, controls, 1 / 30, open, true);
    assert.equal(boxesOverlap({ ...me, hl: car.length / 2, hw: car.width / 2 },
      { ...ahead.body, hl: ahead.length / 2, hw: ahead.width / 2 }), false, 'queue recovery must not cross the stopped car');
  }
  assert.ok(me.x >= 408, 'the complete driver must recover and pass instead of repeatedly stalling');
}
console.log('PASS tight-queue recovery through actual vehicle physics without contact');
