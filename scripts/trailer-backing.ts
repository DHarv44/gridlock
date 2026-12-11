// Headless checks of honest trailer kinematics (shared/sim/trailer.ts, server systems/trailers.ts):
// backing a semi straight needs constant correction and folds without it; a driver who corrects
// (backingSteer, the AI's way) backs it straight; the trailer swings the opposite way to the
// steering; pulling around a curve it cuts inside by the geometry's amount (off-tracking); backed
// into a wall the whole rig stops, the trailer isn't swung free; held over, it jackknifes and binds.
// `npx tsx scripts/trailer-backing.ts`
export {};
process.env.GRIDLOCK_DATA = 'data-smoke/trailer-backing';
const { Room } = await import('../src/server/room');
const { RULES, vehicleIndex } = await import('../src/shared/packs');
const { backingSteer, hitchOffset, rollingYawRate, stepVehicle, trailerAxle, trailerCentre, trailerFold } = await import('../src/shared/sim/physics');
const { wrapAngle } = await import('../src/shared/math');
const { spawnVehicle } = await import('../src/server/game/factory');
const { updateTrailers } = await import('../src/server/game/systems/trailers');

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const deg = (r: number) => `${(r * 57.3).toFixed(1)}°`;

const room = new Room('TRAILERBACK', RULES.citySeed);
room.stop();
const w = room.world;
const DT = 1 / 30;

// Open ground: a 140 m square with nothing standing in it (the sea off the island will do).
function clearSpot(): { x: number; y: number } {
  const size = 140;
  for (let y = -400; y < 4000; y += 50) for (let x = -400; x < 4000; x += 50) {
    let any = false;
    w.statics.near(x - size / 2, y - size / 2, x + size / 2, y + size / 2, () => { any = true; }, () => { any = true; });
    if (!any && !w.statics.terrain) return { x, y };
  }
  throw new Error('no open ground');
}
const open = clearSpot();

type Rig = ReturnType<typeof spawnVehicle>;
function rig(rel = 0, x = open.x, y = open.y): Rig {
  for (const v of [...w.vehicles.values()]) w.vehicles.delete(v.id);
  const v = spawnVehicle(w, vehicleIndex('semi'), x, y, 0);
  v.trailer = rel;
  return v;
}
const relOf = (v: Rig) => wrapAngle(v.trailer - v.body.angle);
function tick(v: Rig, throttle: number, steer: number): void {
  stepVehicle(v.body, v.spec, { throttle, steer, handbrake: false, up: false, down: false } as never, DT, w.statics, true);
  updateTrailers(w, DT);
}
/** Reverses `meters`; `steer` per tick (a number or a driver). */
function back(v: Rig, meters: number, steer: (v: Rig) => number, maxTicks = 60 * 30): number {
  const x0 = v.body.x, y0 = v.body.y;
  let worst = 0;
  for (let t = 0; t < maxTicks && Math.hypot(v.body.x - x0, v.body.y - y0) < meters; t++) {
    tick(v, -0.7, steer(v));
    worst = Math.max(worst, Math.abs(relOf(v)));
  }
  return worst;
}
const driver = (v: Rig) => backingSteer(v.body, v.spec, v.trailer, rollingYawRate(v.spec, Math.hypot(v.body.vx, v.body.vy)));

// 1. No self-straightening: a trailer 2° off line, backed with the wheel straight, folds.
{
  const v = rig(0.035);
  back(v, 25, () => 0);
  check(Math.abs(relOf(v)) > 0.35, `2° off, backed 25 m with the wheel straight it folds (${deg(relOf(v))})`);
  const v2 = rig(0.17);
  const r0 = relOf(v2);
  for (let t = 0; t < 30; t++) tick(v2, -0.7, 0);
  check(Math.abs(relOf(v2)) > Math.abs(r0), `10° off it swings further, not back in line (${deg(r0)} → ${deg(relOf(v2))})`);
}

// 2. Corrected all the way (the AI's backingSteer), it backs dead straight.
{
  const v = rig(0.035);
  const worst = back(v, 40, driver);
  const across = Math.abs(v.body.y - open.y);
  check(worst < 0.07, `steered for it, it backs 40 m with the trailer within ${deg(worst)} of the cab`);
  check(across < 2 && Math.abs(wrapAngle(v.body.angle)) < 0.12, `and stays on its line (${across.toFixed(1)} m off, heading ${deg(v.body.angle)})`);
}

// 3. Opposite to the steering: backing with the wheel over, the cab yaws one way and the trailer
//    swings around the other way relative to it.
{
  const v = rig(0);
  for (let t = 0; t < 30; t++) tick(v, -0.7, 0);
  const a0 = v.body.angle, r0 = relOf(v);
  for (let t = 0; t < 24; t++) tick(v, -0.7, 1);
  const yaw = wrapAngle(v.body.angle - a0), swing = relOf(v) - r0;
  check(Math.abs(yaw) > 0.05 && Math.sign(swing) === -Math.sign(yaw), `the trailer swings opposite to the cab (cab ${deg(yaw)}, trailer ${deg(swing)} against it)`);
}

// 4. Off-tracking: around a steady curve the trailer's axle runs inside the hitch by the geometry
//    (radius √(R² − axle²)), well inside the tractor's own rear wheels.
{
  const v = rig(0);
  const pts: { rx: number; ry: number; hx: number; hy: number; ax: number; ay: number }[] = [];
  const pivot = v.spec.rearAxle ?? 0, off = hitchOffset(v.spec), axle = trailerAxle(v.spec);
  for (let t = 0; t < 90 * 30; t++) {
    const vf = Math.hypot(v.body.vx, v.body.vy);
    tick(v, vf < 3 ? 0.5 : 0, 0.5);
    if (t < 60 * 30) continue;
    const c = Math.cos(v.body.angle), s = Math.sin(v.body.angle);
    const hx = v.body.x - c * off, hy = v.body.y - s * off;
    pts.push({ rx: v.body.x - c * pivot, ry: v.body.y - s * pivot, hx, hy, ax: hx - Math.cos(v.trailer) * axle, ay: hy - Math.sin(v.trailer) * axle });
  }
  const cx = pts.reduce((a, p) => a + p.rx, 0) / pts.length, cy = pts.reduce((a, p) => a + p.ry, 0) / pts.length;
  const mean = (f: (p: typeof pts[number]) => number) => pts.reduce((a, p) => a + f(p), 0) / pts.length;
  const rRear = mean((p) => Math.hypot(p.rx - cx, p.ry - cy)), rHitch = mean((p) => Math.hypot(p.hx - cx, p.hy - cy));
  const rAxle = mean((p) => Math.hypot(p.ax - cx, p.ay - cy)), want = Math.sqrt(rHitch * rHitch - axle * axle);
  check(Math.abs(rAxle - want) < 0.4, `around a ${rRear.toFixed(1)} m curve the trailer's axle runs at ${rAxle.toFixed(1)} m (geometry: ${want.toFixed(1)} m)`);
  check(rRear - rAxle > 2, `cutting ${(rRear - rAxle).toFixed(1)} m inside the tractor's rear wheels`);
}

// 5. A wall behind it: backed square into it, the whole rig stops; the trailer stays in line.
{
  const v = rig(0);
  const tail = open.x - hitchOffset(v.spec) - v.spec.trailer!.length;
  const wall = { x0: tail - 7, x1: tail - 6, y0: open.y - 8, y1: open.y + 8, h: 3 };
  (w.statics as unknown as { addBox(b: typeof wall): void }).addBox(wall);
  let worst = 0, deepest = 0;
  for (let t = 0; t < 10 * 30; t++) {
    tick(v, -0.7, driver(v));
    worst = Math.max(worst, Math.abs(relOf(v)));
    const c = trailerCentre(v.body, v.spec, v.trailer), rearX = c.x - Math.cos(v.trailer) * v.spec.trailer!.length / 2;
    deepest = Math.max(deepest, wall.x1 - rearX);
  }
  const speed = Math.hypot(v.body.vx, v.body.vy);
  check(speed < 0.3 && deepest < 0.3, `backed into a wall the rig stops (${speed.toFixed(2)} m/s, ${Math.max(0, deepest).toFixed(2)} m into it)`);
  check(worst < 0.1, `and the trailer isn't swung free along it (${deg(worst)} off the cab)`);
  // Pulls away again.
  for (let t = 0; t < 3 * 30; t++) tick(v, 1, 0);
  check(v.body.x > open.x - 9, 'then pulls away from it');
  wall.h = 0; // gone for the rest
}

// 6. Held over at full lock while backing, it folds to the stop and binds: the rig won't go back.
{
  const v = rig(0, open.x + 30, open.y + 30);
  back(v, 30, () => 1, 12 * 30);
  const fold = Math.abs(relOf(v));
  check(fold >= trailerFold(v.spec) - 0.03 && !!v.jackknifed, `held over, it jackknifes (${deg(fold)})`);
  const x0 = v.body.x, y0 = v.body.y;
  for (let t = 0; t < 60; t++) tick(v, -1, 1);
  check(Math.hypot(v.body.x - x0, v.body.y - y0) < 1, 'and binds: it won\'t back any further');
  for (let t = 0; t < 8 * 30; t++) tick(v, 0.6, 0);
  check(Math.abs(relOf(v)) < 0.3 && !v.jackknifed, `pulled forward it straightens out (${deg(relOf(v))})`);
}

// The fifth-wheel pivots under the cab, but a full-width trailer box must
// stop turning before its near front corner swings through the sleeper.
{
  const spec = rig().spec;
  const fold = trailerFold(spec), hitch = hitchOffset(spec);
  const cabBack = -0.1 * spec.length; // semiTractor cabin rear in vehicleModels.ts
  const frontCorner = -hitch + spec.trailer!.width / 2 * Math.sin(fold);
  check(frontCorner < cabBack - 0.05,
    `fifth-wheel limit leaves ${(cabBack - frontCorner).toFixed(2)} m of cab clearance`);
}
// A very small difference between a rounded network heading and the live
// predicted heading must not throw away the trailer's pin/axle velocity.
{
  const v = rig(), a = v.trailer;
  const one = { ...v.body }, two = { ...v.body };
  const { stepTrailer } = await import('../src/shared/sim/physics');
  const m1 = { rate: .14, vx: 7, vy: .3, at: a };
  const m2 = { ...m1, at: a + .005 };
  const b1 = stepTrailer(one, v.spec, a, DT, undefined, { motion: m1 });
  const b2 = stepTrailer(two, v.spec, a, DT, undefined, { motion: m2 });
  check(Math.abs(b1.angle - b2.angle) < 1e-10 &&
    Math.abs(one.vx - two.vx) < 1e-10 && Math.abs(one.av - two.av) < 1e-10,
    'rounded network heading does not reset hitch momentum');
}

console.log(failures ? `\n${failures} FAILED` : '\nall trailer-backing checks passed');
process.exit(failures ? 1 : 0);
