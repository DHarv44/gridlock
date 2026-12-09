// Exercise the real client playback clock and its moving-car contacts. Synthetic
// constant motion isolates network delivery from acceleration, turning and AI.
import assert from 'node:assert/strict';
import { EntityStore } from '../src/client/net/entities';
import { obstacleLead, vehicleObstacles } from '../src/client/game/obstacles';
import { obbVsObb } from '../src/shared/sim/dynamic';
import { VEHICLES, vehicleIndex } from '../src/shared/packs';
import { EK } from '../src/shared/protocol';

let clock = 0;
const real = Object.getOwnPropertyDescriptor(performance, 'now');
Object.defineProperty(performance, 'now', { configurable: true, value: () => clock });

const sedan = vehicleIndex('sedan'), spec = VEHICLES[sedan];
function delivery(kind: number, speed: number, nearby = false): void {
  const store = new EntityStore();
  const packets: [number, number][] = [];
  for (let n = 0; n < 90; n++) packets.push([n * 1000 / 15, n * 1000 / 15]);
  // RTQR delivered only one update for each six simulated ticks here.
  let at = packets.at(-1)![0], st = at;
  for (const gap of [794, 315, 213, 183, 202, 239, 151, 125, 719, 318, 660, 395, 160, 144]) {
    packets.push([at += gap, st += 200]);
  }
  for (let n = 0; n < 190; n++) {
    st += 1000 / 15;
    at = Math.max(st, at + 30);
    packets.push([at, st]);
  }
  let prev = NaN, worst = 0, slow = 0, longest = 0;
  for (let frame = 0; frame < 1200; frame++) {
    const now = frame * 1000 / 60;
    while (packets.length && packets[0][0] <= now) {
      const [arrival, time] = packets.shift()!;
      clock = arrival;
      store.ingest(time, [[1, kind, sedan, 100 + speed * time / 1000, 100, 0, 0, 0, 0, 0, 0, 0, 0, 0]], []);
    }
    clock = now;
    store.update(now, nearby ? { x: 100 + speed * now / 1000, y: 101, vid: 0,
      leadMs: obstacleLead(75, store.delay) * 1000 } : undefined);
    const x = store.all.get(1)!.x;
    if (frame > 120) {
      const rate = (x - prev) * 60 / speed;
      assert(rate >= -0.001, 'the observer never sees a reversal on a straight path');
      worst = Math.max(worst, rate);
      slow = rate < 0.1 ? slow + 1 : 0;
      longest = Math.max(longest, slow);
    }
    prev = x;
  }
  assert(worst < 1.42 && longest < (nearby ? 13 : 8), 'bounded recovery from multiple stalls');
  assert(Math.abs(store.renderTime - clock) < 500, 'the playback clock catches up');
  console.log('Observer at', speed, 'm/s, peak speed ratio', worst.toFixed(2), 'longest near-stop', Math.round(longest * 1000 / 60), 'ms');
}

function contact(rtt: number, delay: number, crossing: boolean): void {
  const store = new EntityStore(), leadMs = obstacleLead(rtt, delay) * 1000;
  const own = { x: 100, y: 100, angle: 0, hl: spec.length / 2, hw: spec.width / 2 };
  const focus = { ...own, vid: 1, leadMs };
  let sawGap = false, hit = false;
  for (let i = 0; i < 32; i++) {
    clock = i * 1000 / 15;
    const d = 20 - i;
    store.ingest(clock, [[2, EK.Veh, sedan, 100 + (crossing ? 0 : d), 100 + (crossing ? d : 0),
      crossing ? -Math.PI / 2 : Math.PI, 0, 0, 0, 0, 0, 0]], []);
    store.delay = delay;
    store.update(clock, focus);
    const e = store.all.get(2)!;
    const drawn = { x: e.x, y: e.y, angle: e.angle, hl: own.hl, hw: own.hw };
    const box = vehicleObstacles(store, 100, 100, 1, false)[0];
    assert.equal(box.x, e.x);
    assert.equal(box.y, e.y);
    assert.equal(box.angle, e.angle);
    const visible = obbVsObb(own, drawn);
    assert.deepEqual(obbVsObb(own, box), visible);
    if (visible) hit = true;
    else if (!hit) sawGap = true;
  }
  assert(sawGap && hit, 'a real contact follows a clear approach');
}

try {
  delivery(EK.Ped, 3);
  delivery(EK.Veh, 15);
  delivery(EK.Veh, 15, true);
  for (const [ping, delay] of [[52, 94], [96, 122], [183, 350]]) {
    contact(ping, delay, false);
    contact(ping, delay, true);
  }
  console.log('Oncoming and crossing traffic agree with the displayed pose.');
} finally {
  if (real) Object.defineProperty(performance, 'now', real);
  else Reflect.deleteProperty(performance, 'now');
}
