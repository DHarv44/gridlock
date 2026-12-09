// Headless checks of touch driving (game/pointDrive.ts) through the shared physics on open ground:
// the thumb points where to go, as on foot. Pointing anywhere ahead or to the side turns the car to
// that heading and drives it; pointing behind on the move is a handbrake turn (a long rig brakes);
// pointing behind at a crawl backs up that way; letting go stops it. `npx tsx scripts/pointdrive.ts`
import { PointDrive } from '../src/client/game/pointDrive';
import { analogDrive } from '../src/client/game/analogDrive';
import { angleDiff } from '../src/shared/math';
import { VEHICLES } from '../src/shared/packs';
import { flies, floats, handbrakeTurns, onRails } from '../src/shared/sim/kinds';
import { type Body, type Controls, stepVehicle } from '../src/shared/sim/physics';
import type { StaticWorld } from '../src/shared/world/collision';

let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };
const DT = 1 / 30, DEG = Math.PI / 180;
const open = { resolveObb: () => null, gradeAt: () => 0, cliff: () => null } as unknown as StaticWorld;
const ctl = (o: Partial<Controls>): Controls => ({ mx: 0, my: 0, throttle: 0, steer: 0, handbrake: false, sprint: false, up: false, down: false, ...o } as Controls);
const at = (angle: number, speed = 0): Body => ({ x: 0, y: 0, angle, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, av: 0, alt: 0 });
const along = (b: Body, dir: number) => b.vx * Math.cos(dir) + b.vy * Math.sin(dir);
const vf = (b: Body) => b.vx * Math.cos(b.angle) + b.vy * Math.sin(b.angle);
const moving = (b: Body) => Math.atan2(b.vy, b.vx);
const deg = (a: number) => Math.round(a / DEG);

/** Holds the thumb at `dir` (screen angle; null = let go) for `secs`, stepping the physics. */
let pulled = false; // did the last hold() pull the handbrake?
function hold(b: Body, spec: (typeof VEHICLES)[number], pd: PointDrive, dir: number | null, secs: number, push = 1): void {
  const stick = dir === null ? { x: 0, y: 0 } : { x: Math.cos(dir) * push, y: Math.sin(dir) * push };
  pulled = false;
  for (let t = 0; t < secs; t += DT) {
    const d = pd.step(stick, b.angle, b.vx, b.vy, spec, DT);
    pulled ||= d.handbrake;
    stepVehicle(b, spec, ctl(d), DT, open, true);
  }
}

// Everything a player drives on the ground (aircraft and boats steer the same way but don't back
// up or stop dead; trains run on the railway; horses step through gaits, so heading only).
for (const spec of VEHICLES.filter(v => !flies(v) && !floats(v) && !onRails(v) && !v.turret && v.seats > 0)) {
  const id = spec.id;
  if (spec.gaits) {
    const b = at(0), pd = new PointDrive();
    hold(b, spec, pd, 90 * DEG, 5);
    check(Math.abs(angleDiff(b.angle, 90 * DEG)) < 10 * DEG && vf(b) > 1, `${id}: thumb 90° -> heading ${deg(b.angle)}° at ${vf(b).toFixed(1)} m/s`);
    hold(b, spec, pd, -90 * DEG, 5);
    check(Math.abs(angleDiff(b.angle, -90 * DEG)) < 10 * DEG && vf(b) > 1, `${id}: thumb behind -> walks round, heading ${deg(b.angle)}° at ${vf(b).toFixed(1)} m/s`);
    continue;
  }
  // From a standstill facing east, point each way round the clock.
  for (const want of [0, 45, 90, -90, 110, -110]) {
    const b = at(0), pd = new PointDrive();
    hold(b, spec, pd, want * DEG, 4);
    const off = Math.abs(angleDiff(b.angle, want * DEG)), goes = Math.abs(angleDiff(moving(b), want * DEG));
    check(off < 8 * DEG && goes < 10 * DEG && vf(b) > 3, `${id}: thumb ${want}° from a stop -> heading ${deg(b.angle)}°, moving ${deg(moving(b))}° at ${vf(b).toFixed(1)} m/s`);
  }
  // Straight back from a stop: it reverses that way, nose still forward.
  {
    const b = at(0), pd = new PointDrive();
    hold(b, spec, pd, Math.PI, 2);
    check(vf(b) < -1 && Math.abs(angleDiff(moving(b), Math.PI)) < 10 * DEG, `${id}: thumb behind from a stop backs up (${vf(b).toFixed(1)} m/s)`);
  }
  // Backing up toward a direction off to the side: the tail swings round to it.
  {
    const b = at(0), pd = new PointDrive();
    hold(b, spec, pd, Math.PI, 0.6);
    hold(b, spec, pd, 150 * DEG, 3);
    check(Math.abs(angleDiff(moving(b), 150 * DEG)) < 15 * DEG, `${id}: backing up, the tail follows the thumb (moving ${deg(moving(b))}°, wanted 150°)`);
  }
  // On the move, pointing behind (a little to one side or dead behind): a handbrake turn that comes
  // round to face the thumb and drives off that way. A long rig brakes, then backs up.
  for (const [speed, back] of [[8, 170], [16, -165], [24, 180]]) {
    const v0 = Math.min(speed, spec.maxSpeed * 0.8);
    const b = at(0, v0), pd = new PointDrive(), want = back * DEG;
    hold(b, spec, pd, want, 4);
    if (handbrakeTurns(spec)) {
      check(pulled && Math.abs(angleDiff(b.angle, want)) < 12 * DEG && along(b, want) > 3,
        `${id}: thumb ${back}° at ${v0.toFixed(0)} m/s: handbrake turn, faces ${deg(b.angle)}°, drives off at ${along(b, want).toFixed(1)} m/s`);
    } else {
      check(!pulled && vf(b) < -1, `${id}: thumb behind at ${v0.toFixed(0)} m/s: brakes, then backs up (${vf(b).toFixed(1)} m/s)`);
    }
  }
  // Let go at speed: it stops and stays stopped (it doesn't set off backwards).
  {
    const b = at(0, Math.min(15, spec.maxSpeed * 0.7)), pd = new PointDrive();
    hold(b, spec, pd, null, 6);
    check(Math.hypot(b.vx, b.vy) < 0.6, `${id}: let go and it stops (${Math.hypot(b.vx, b.vy).toFixed(2)} m/s after 6 s)`);
  }
  // Driving one way, swing the thumb a quarter turn: it comes round without weaving.
  {
    const b = at(0, 12), pd = new PointDrive();
    hold(b, spec, pd, 0, 0.5);
    hold(b, spec, pd, 90 * DEG, 3);
    let weave = 0, last = b.angle;
    for (let t = 0; t < 2; t += DT) { hold(b, spec, pd, 90 * DEG, DT); weave = Math.max(weave, Math.abs(angleDiff(b.angle, last))); last = b.angle; }
    check(Math.abs(angleDiff(b.angle, 90 * DEG)) < 6 * DEG, `${id}: quarter turn on the move settles on the new heading (${deg(b.angle)}°)`);
  }
  // At speed: a thumb is never still. Its wobble mustn't weave the car, but a real swing still turns it.
  if (handbrakeTurns(spec)) {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5;
    const b = at(0, spec.maxSpeed * 0.9), pd = new PointDrive();
    let a = 0, sq = 0, n = 0;
    for (let t = 0; t < 6; t += DT) {
      a = Math.max(-8 * DEG, Math.min(8 * DEG, a + rnd() * 4 * DEG));
      hold(b, spec, pd, a, DT);
      if (t > 1) { sq += moving(b) ** 2; n++; }
    }
    const wobble = Math.sqrt(sq / n) / DEG;
    const s = at(0, spec.maxSpeed * 0.9), ps = new PointDrive();
    let t = 0;
    while (t < 3 && Math.abs(angleDiff(moving(s), 30 * DEG)) > 5 * DEG) { hold(s, spec, ps, 30 * DEG, DT); t += DT; }
    check(wobble < 3.2 && t < 2, `${id}: at top speed a wobbling thumb weaves ${wobble.toFixed(1)}° rms; a 30° swing takes ${t.toFixed(1)} s`);
  }
  // A light push is a slow drive.
  {
    const b = at(0), pd = new PointDrive();
    hold(b, spec, pd, 0, 6, 0.35);
    const full = at(0), pd2 = new PointDrive();
    hold(full, spec, pd2, 0, 6, 1);
    check(vf(b) < vf(full) * 0.8, `${id}: a light push drives slower (${vf(b).toFixed(1)} vs ${vf(full).toFixed(1)} m/s)`);
  }
}

// Behind the car (first person, the chase view): the thumb is an analog stick (game/analogDrive.ts).
for (const spec of VEHICLES.filter(v => handbrakeTurns(v) && !v.turret && v.seats > 0)) {
  const id = spec.id;
  const drive = (b: Body, s: { x: number; y: number }, secs: number) => {
    for (let t = 0; t < secs; t += DT) stepVehicle(b, spec, ctl(analogDrive(s, vf(b), spec)), DT, open, true);
  };
  const slip = (deg: number) => { const r = deg * DEG; return { x: Math.sin(r), y: -Math.cos(r) }; };
  const a = at(0, 10); drive(a, slip(10), 1);
  const f = at(0, 10); drive(f, { x: 1, y: 0 }, 1);
  check(Math.abs(a.angle) < 8 * DEG && Math.abs(f.angle) > Math.max(20 * DEG, Math.abs(a.angle) * 5),
    `${id}: behind the car, a thumb 10° off turns ${deg(a.angle)}° in a second; full across turns ${deg(f.angle)}°`);
  const g = at(0); drive(g, { x: 0, y: -1 }, 3);
  const s0 = vf(g); drive(g, { x: 0, y: 1 }, 1.2);
  const s1 = vf(g); drive(g, { x: 0, y: 1 }, 4);
  check(s0 > 4 && s1 < s0 && vf(g) < -1, `${id}: behind the car, up drives (${s0.toFixed(1)} m/s), down brakes (${s1.toFixed(1)}) then backs up (${vf(g).toFixed(1)})`);
  const l = at(0, 15); drive(l, { x: 0, y: 0 }, 6);
  check(Math.hypot(l.vx, l.vy) < 0.6, `${id}: behind the car, let go and it stops`);
}

console.log(failures ? `${failures} check(s) failed` : 'all touch driving checks passed');
process.exit(failures ? 1 : 0);
