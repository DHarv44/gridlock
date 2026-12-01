// Headless check of driving over a real network's timing: a player drives a car while the client
// predicts it (client/game/predict.ts) and the server runs its own clock (room.ts). Inputs and
// snapshots arrive late and unevenly (latency plus jitter, in order as over a WebSocket), the
// server's timer fires late now and then (as Node's does on Windows), and the browser's frames
// are uneven. Every correction the client takes when a snapshot arrives is the car jumping on
// screen: on open road they should be rare and small. The town's emptied (no traffic, people or
// parked cars) so only the timing's on trial. `npx tsx scripts/netcode.ts` (NETDBG=1 lists them)
import { VEHICLES, vehicleIndex } from '../src/shared/packs';
import { type InputMsg, Mode, type S2C, TICK_HZ } from '../src/shared/protocol';
import { DT } from '../src/shared/sim/physics';
import { Predictor } from '../src/client/game/predict';
import type { StreetPropsView } from '../src/client/render/breakables';
import { Breakables } from '../src/shared/world/breakables';
import { seatPed, spawnVehicle } from '../src/server/game/factory';
import { Room } from '../src/server/room';

process.env.GRIDLOCK_DATA = process.env.GRIDLOCK_DATA ?? 'data-smoke';
let failures = 0;
const check = (ok: boolean, what: string) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}`); if (!ok) failures++; };

/** A seeded random (the run's the same every time). */
let seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

interface Run { corrections: number[]; snaps: number; worst: number; top: number; starved: number; hit?: boolean }

function drive(label: string, seconds: number, lag: number, jitter: number, serverLate: number, hitch: number, crash = false): Run {
  seed = 7;
  const room = new Room('NETC', 4242);
  room.stop();
  const inbox: { at: number; m: S2C }[] = [];
  let now = 0; // ms
  let snapLag = lag;
  const pl = room.join('driver', { send: (d) => { if (d.startsWith('{"t":"s"')) { snapLag = Math.max(snapLag, now + lag + rnd() * jitter) - now; inbox.push({ at: now + snapLag, m: JSON.parse(d) as S2C }); } }, close: () => {} });
  if (typeof pl === 'string') throw new Error(pl);
  room.stop();
  const w = room.world;
  // Quiet the city (no traffic or people to bump): only the timing's on trial here.
  for (const p of [...w.peds.values()]) if (p.id !== pl.pid) w.peds.delete(p.id);
  for (const v of [...w.vehicles.values()]) w.vehicles.delete(v.id);
  const me = w.peds.get(pl.pid)!;
  // A long straight road near the middle of town, driven along from one end.
  const segs = [...w.map.city.segs];
  const cx = segs.reduce((a, s) => a + s.x0, 0) / segs.length, cy = segs.reduce((a, s) => a + s.y0, 0) / segs.length;
  const road = segs.filter((s) => !s.bridge && !s.trail && Math.hypot(s.x1 - s.x0, s.y1 - s.y0) > 120)
    .sort((a, b) => Math.hypot(a.x0 - cx, a.y0 - cy) - Math.hypot(b.x0 - cx, b.y0 - cy))[0];
  const startX = road.x0 + (road.axis === 'h' ? 10 : 2), startY = road.y0 + (road.axis === 'v' ? 10 : 2), startA = road.axis === 'h' ? 0 : Math.PI / 2;
  const car = spawnVehicle(w, vehicleIndex('sedan'), startX, startY, startA);
  // `crash`: a car parked in the lane 60 m on, a little off centre (a glancing blow, so a spin).
  const along = (m: number, side: number) => road.axis === 'h' ? { x: startX + m, y: startY + side } : { x: startX - side, y: startY + m };
  const parkAt = along(60, -1.6);
  const parked = crash ? spawnVehicle(w, vehicleIndex('sedan'), parkAt.x, parkAt.y, startA) : null;
  let lastReset = 0;
  seatPed(w, me, car, 0);
  // The client.
  const pred = new Predictor(w.statics, w.map);
  // Street props, as the client's drawn ones (render/breakables.ts) without the drawing.
  const knocked = new Set<number>();
  pred.furniture = { props: new Breakables(w.map.city), standing: (i: number) => !knocked.has(i), knock: (i: number) => { knocked.add(i); } } as unknown as StreetPropsView;
  const out: { at: number; inp: InputMsg }[] = [];
  let seq = 0, inLag = lag;
  let cAcc = 0, cLast = 0, sAcc = 0, sLast = 0, nextServer = 0, nextFrame = 0;
  const run: Run = { corrections: [], snaps: 0, worst: 0, top: 0, starved: 0 };
  const end = seconds * 1000;
  let first = true;
  for (now = 0; now < end; now += 1) {
    // Server: a timer meant for every half tick, at the OS's timer grain (15.6 ms), late now and then.
    if (now >= nextServer) {
      sAcc += now - sLast; sLast = now;
      for (let n = 0; sAcc >= 1000 / TICK_HZ && n < 4; n++) {
        sAcc -= 1000 / TICK_HZ;
        if (!pl.queue.length && now > 3000) run.starved++;
        room.tick();
        // Nobody else in town (the population keeps parking cars and walking people in).
        for (const id of [...w.vehicles.keys()]) if (id !== car.id && id !== parked?.id) w.vehicles.delete(id);
        for (const id of [...w.peds.keys()]) if (id !== me.id) w.peds.delete(id);
        // Back to the start of the road now and then, before it runs out (not counted: a teleport).
        if (now - lastReset > 5000) {
          lastReset = now;
          car.body.x = startX; car.body.y = startY; car.body.angle = startA; car.body.vx = car.body.vy = car.body.av = 0;
          car.hp = car.spec.hp; car.burning = -1; me.hp = 100;
          if (parked) { Object.assign(parked.body, { x: parkAt.x, y: parkAt.y, angle: startA, vx: 0, vy: 0, av: 0 }); parked.hp = parked.spec.hp; parked.burning = -1; }
        }
      }
      nextServer = now + 15.625 * (rnd() < serverLate ? 2 + Math.floor(rnd() * 2) : 1);
    }
    // Inputs reach the server.
    while (out.length && out[0].at <= now) pl.queue.push(out.shift()!.inp);
    // Snapshots reach the client.
    while (inbox.length && inbox[0].at <= now) {
      const m = inbox.shift()!.m;
      if (m.t !== 's') continue;
      const bx = pred.body.x, by = pred.body.y;
      const was = pred.active;
      pred.reconcile(m.you, m.ack);
      if (was && m.you.mode === Mode.Driver && now > 3000 && now - lastReset > 1000) {
        const d = Math.hypot(pred.body.x - bx, pred.body.y - by);
        run.snaps++;
        if (d > 0.05) run.corrections.push(d);
        if (parked && Math.hypot(parked.body.vx, parked.body.vy) > 1) run.hit = true;
        if (d > 0.05 && process.env.NETDBG) console.log(`  correction ${d.toFixed(2)} m at ${now} ms (${now - lastReset} after reset), queue ${pl.queue.length}, car ${car.body.x.toFixed(1)},${car.body.y.toFixed(1)} v ${Math.hypot(car.body.vx, car.body.vy).toFixed(1)}`);
        run.worst = Math.max(run.worst, d);
        run.top = Math.max(run.top, Math.hypot(pred.body.vx, pred.body.vy));
      }
    }
    // Client frames: about 60 a second, uneven, and every few seconds a long one (a collection,
    // a new stretch of town being built: driving's when the browser hitches most).
    if (now >= nextFrame) {
      nextFrame = now + 16 + (rnd() < 0.1 ? rnd() * 20 : 0) + (rnd() < hitch ? 60 + rnd() * 90 : 0);
      cAcc += (now - cLast) / 1000; cLast = now;
      for (let n = 0; cAcc >= DT && n < 4; n++) {
        cAcc -= DT;
        if (!pred.active && !first) continue;
        first = false;
        const t = now / 1000;
        // Full gas down the road with small steering weaves (back to its start every 5 s).
        const inp: InputMsg = [++seq, 0, 0, 1, Math.sin(t * 2.1) * 0.05, 0, 0, -1];
        // The parked car where the server has it (the client's obstacleLead aims for that).
        if (parked) pred.obstacles = [{ x: parked.body.x, y: parked.body.y, angle: parked.body.angle, hl: parked.spec.length / 2, hw: parked.spec.width / 2, id: parked.id, vx: parked.body.vx, vy: parked.body.vy, heft: parked.spec }];
        pred.apply(inp);
        inLag = Math.max(inLag, now + lag + rnd() * jitter) - now; // in order, as over TCP
        out.push({ at: now + inLag, inp });
        inLag = Math.max(lag, inLag - 1);
      }
    }
    snapLag = Math.max(lag, snapLag - 1);
  }
  const c = run.corrections;
  const avg = c.length ? c.reduce((a, b) => a + b, 0) / c.length : 0;
  console.log(`  ${label}: ${run.snaps} snapshots, ${c.length} corrections (${((c.length / Math.max(1, run.snaps)) * 100).toFixed(1)}%), avg ${avg.toFixed(2)} m, worst ${run.worst.toFixed(2)} m; ${VEHICLES[car.type].id} up to ${run.top.toFixed(0)} m/s; ${run.starved} ticks with no input waiting`);
  return run;
}

const steady = drive('steady network', 30, 30, 0, 0, 0);
check(steady.corrections.length <= steady.snaps * 0.02, 'a steady network: the car is almost never corrected');
const jittery = drive('jittery network', 30, 30, 25, 0.1, 0);
check(jittery.corrections.length <= jittery.snaps * 0.02, 'jitter and a late server timer: corrections stay rare');
const hitchy = drive('browser hitches', 30, 30, 25, 0.1, 0.01);
check(hitchy.corrections.length <= hitchy.snaps * 0.02, 'long browser frames: corrections stay rare');
const bad = drive('bad network', 30, 80, 60, 0.15, 0.01);
check(bad.corrections.length <= bad.snaps * 0.03, 'a bad network: corrections stay rare');
const crash = drive('crashing into a parked car', 30, 30, 10, 0, 0, true);
check(!!crash.hit, 'the crash run really hits the parked car');
check(crash.worst < 0.5, 'a crash: the client bumps the way the server does (no jump over half a metre)');
for (const r of [steady, jittery, hitchy, bad]) r.corrections.sort((a, b) => b - a);
check([steady, jittery, hitchy, bad].every((r) => (r.corrections[1] ?? 0) < 0.5), 'no repeated big jumps (over half a metre)');
console.log(failures ? `${failures} FAILED` : 'all ok');
process.exit(failures ? 1 : 0);
