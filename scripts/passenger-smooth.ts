// Riding as a passenger (client/net/entities.ts): your view follows the car through the snapshot
// stream, not prediction, so any unevenness there moves the whole screen. A car drives a steady
// line; its snapshots reach the client with network jitter (late ones, bunches, the odd spike);
// the store is drawn at 60 fps; how evenly does the car move from frame to frame?
import assert from 'node:assert/strict';
import { EK, SNAP_EVERY, TICK_HZ } from '../src/shared/protocol';

let clock = 0;
Object.defineProperty(globalThis, 'performance', { value: { now: () => clock }, configurable: true });
const { EntityStore } = await import('../src/client/net/entities');

/** A seeded random (the same run every time). */
let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32);

interface Result { worst: number; back: number; stalls: number; jerk: number; speedSwing: number }

/** A car going round a 40 m circle at 15 m/s, braking to a stop every 8 s and pulling away: where
 *  it is at server time `st` (ms). */
function circling(st: number): [number, number] {
  const cycle = 8000, s = st % cycle / 1000, laps = Math.floor(st / cycle);
  // 3 s pulling away (5 m/s²), 3.5 s at 15 m/s, 1 s braking hard to 0, half a second stopped.
  const per = 22.5 + 52.5 + 7.5;
  const d = laps * per + (s < 3 ? 2.5 * s * s : s < 6.5 ? 22.5 + 15 * (s - 3) : s < 7.5 ? 75 + 15 * (s - 6.5) - 7.5 * (s - 6.5) ** 2 : per);
  const a = d / 40;
  return [500 + Math.cos(a) * 40, 500 + Math.sin(a) * 40];
}

/** Round the circle with jitter: how far the drawn car strays from where it truly was, and its worst judder. */
function circle(label: string, jitter: () => number, seconds = 40): { stray: number; jerk: number } {
  seed = 11; clock = 0;
  const store = new EntityStore();
  const snapMs = (1000 * SNAP_EVERY) / TICK_HZ, frameMs = 1000 / 60;
  const arrivals: { at: number; st: number }[] = [];
  let lastAt = 0;
  for (let st = 0; st < seconds * 1000; st += snapMs) { const at = Math.max(lastAt, st + 40 + jitter()); arrivals.push({ at, st }); lastAt = at; }
  let k = 0, stray = 0, jerk = 0;
  let prev: [number, number, number, number] | null = null, prevStep: [number, number] | null = null;
  for (let t = 0; t < seconds * 1000; t += frameMs) {
    while (k < arrivals.length && arrivals[k].at <= t) {
      clock = arrivals[k].at;
      const [x, y] = circling(arrivals[k].st);
      store.ingest(arrivals[k].st, [[1, EK.Veh, 0, Math.round(x * 100) / 100, Math.round(y * 100) / 100, 0, 0, 0, 0, 0, 0, 0, 0]], []);
      k++;
    }
    clock = t; store.update(t);
    const e = store.all.get(1);
    if (!e || t < 3000) continue;
    const [tx, ty] = circling(store.renderTime);
    stray = Math.max(stray, Math.hypot(e.x - tx, e.y - ty));
    if (prev) {
      // Judder against the car's own (it pulls away hard): the drawn step less the true one.
      const step: [number, number] = [e.x - prev[0] - (tx - prev[2]), e.y - prev[1] - (ty - prev[3])];
      if (prevStep) jerk = Math.max(jerk, Math.hypot(step[0] - prevStep[0], step[1] - prevStep[1]));
      prevStep = step;
    }
    prev = [e.x, e.y, tx, ty];
  }
  console.log(`${label.padEnd(26)} strays ${stray.toFixed(2)} m from the true line  judder ${jerk.toFixed(3)}`);
  return { stray, jerk };
}

function ride(label: string, jitter: () => number, seconds = 40, speed = 22): Result {
  seed = 7; clock = 0;
  const store = new EntityStore();
  const snapMs = (1000 * SNAP_EVERY) / TICK_HZ, frameMs = 1000 / 60;
  // When each snapshot lands: 40 ms away plus jitter, never before the one ahead of it (one TCP stream).
  const arrivals: { at: number; st: number }[] = [];
  let lastAt = 0;
  for (let st = 0; st < seconds * 1000; st += snapMs) {
    const at = Math.max(lastAt, st + 40 + jitter());
    arrivals.push({ at, st }); lastAt = at;
  }
  const row = (st: number) => [1, EK.Veh, 0, Math.round(speed * st / 10) / 100, 50, 0, 0, 0, 0, 0, 0, 0, 0];
  let k = 0, prevX = NaN, prevV = NaN;
  const steps: number[] = [], speeds: number[] = [];
  for (let t = 0; t < seconds * 1000; t += frameMs) {
    while (k < arrivals.length && arrivals[k].at <= t) { clock = arrivals[k].at; store.ingest(arrivals[k].st, [row(arrivals[k].st)], []); k++; }
    clock = t;
    store.update(t);
    const e = store.all.get(1);
    if (!e || t < 3000) { prevX = e?.x ?? NaN; continue; }
    if (!Number.isNaN(prevX)) steps.push(e.x - prevX);
    speeds.push(Math.hypot(e.vx, e.vy));
    prevX = e.x; prevV = e.vx;
  }
  void prevV;
  const ideal = (speed * frameMs) / 1000;
  const worst = Math.max(...steps.map((s) => Math.abs(s - ideal)));
  const back = steps.filter((s) => s < -0.01).length;
  const stalls = steps.filter((s) => Math.abs(s) < ideal * 0.2).length;
  // Frame-to-frame change in step: what the eye reads as a judder.
  let jerk = 0;
  for (let i = 1; i < steps.length; i++) jerk = Math.max(jerk, Math.abs(steps[i] - steps[i - 1]));
  const speedSwing = Math.max(...speeds) - Math.min(...speeds);
  const r = { worst: +worst.toFixed(3), back, stalls, jerk: +jerk.toFixed(3), speedSwing: +speedSwing.toFixed(2) };
  console.log(`${label.padEnd(26)} ideal ${ideal.toFixed(3)} m/frame  worst off ${r.worst}  backwards ${back}  stalls ${stalls}  judder ${r.jerk}  speed swing ${r.speedSwing} m/s`);
  return r;
}

const steady = ride('steady network', () => 0);
const mild = ride('mild jitter (0-25 ms)', () => rand() * 25);
const home = ride('home wifi (spikes)', () => (rand() < 0.04 ? 120 + rand() * 180 : rand() * 30));
const bad = ride('bad (bunches, 300 ms)', () => (rand() < 0.08 ? 200 + rand() * 250 : rand() * 60));

assert.equal(steady.back + steady.stalls, 0, 'a steady stream moves evenly');
for (const [name, r] of [['mild', mild], ['home', home], ['bad', bad]] as const) {
  assert.equal(r.back, 0, `${name}: the car never goes backwards`);
  assert(r.jerk < 0.25, `${name}: no visible judder (${r.jerk} m between frames)`);
  assert(r.speedSwing < 6, `${name}: the speed (the camera's zoom and lead) holds steady (${r.speedSwing} m/s)`);
}
for (const [name, jitter] of [['circling, steady', () => 0], ['circling, home wifi', () => (rand() < 0.04 ? 120 + rand() * 180 : rand() * 30)]] as const) {
  const r = circle(name, jitter);
  assert(r.stray < 1.2, `${name}: the drawn car keeps to its line (${r.stray.toFixed(2)} m off)`);
  assert(r.jerk < 0.25, `${name}: no visible judder (${r.jerk.toFixed(3)} m)`);
}
console.log('Passenger view smoothness passed.');
