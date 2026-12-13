// Reconstruct the reported Bayhaven queue with fixed poses and no ambient traffic.
import assert from 'node:assert/strict';
import { Room } from '../src/server/room';
import { deterministic } from '../src/server/game/determinism';
import { spawnVehicle, spawnPed, seatPed } from '../src/server/game/factory';
import { cruise } from '../src/server/game/ai/driving';
import { resolveContacts } from '../src/server/game/systems/contacts';
import { pedIndex, vehicleIndex } from '../src/shared/packs';
import { stepVehicle } from '../src/shared/sim/physics';
import { obbVsObb } from '../src/shared/sim/dynamic';

process.env.GRIDLOCK_DATA = 'data-smoke/head-on-queue';
deterministic();
const room = new Room('WAIT', 1337);
room.stop();
const w = room.world, dt = 1 / 30;
function driver(y: number, direction: number) {
  const car = spawnVehicle(w, vehicleIndex('sedan'), 1124, y, direction * Math.PI / 2);
  const ped = spawnPed(w, pedIndex('civilian'), 1124, y);
  seatPed(w, ped, car, 0);
  return { car, ped, y, stopped: 0 };
}

function replay(gap: number, blocked = false) {
  w.vehicles.clear();
  w.peds.clear();
  // Give the vehicle in its own lane the lower ID. The oncoming driver
  // should still make room when both rear corridors are free.
  const north = driver(711, -1), south = driver(706, 1);
  const drivers = [south, north];
  if (gap) drivers.push(driver(706 - gap, 1), driver(711 + gap, -1));
  if (blocked) {
    spawnPed(w, pedIndex('civilian'), 1124, 706 - gap - 3.5);
    spawnPed(w, pedIndex('civilian'), 1124, 711 + gap + 3.5);
  }
  let longest = 0, passed = false;
  for (let i = 0; i < (blocked ? 6 : 20) * 30; i++) {
    w.time += dt;
    w.rebuildHashes();
    for (const { car, ped } of drivers) cruise(w, car, ped, dt);
    if (!i) {
      const a = south.ped.ai!.drive!.pts[0], b = north.ped.ai!.drive!.pts[0];
      assert(a.x < 1124 && a.y > 711 && b.x > 1124 && b.y < 706);
      console.log('South and north targets', a.x, a.y, b.x, b.y);
    }
    if (!gap && i === 60) assert(south.car.body.y < 706 && north.car.body.y === 711);
    for (const d of drivers) {
      const { car } = d;
      if (blocked) assert(Math.abs(car.body.y - d.y) < 0.01, 'hold with pedestrians behind');
      assert(!stepVehicle(car.body, car.spec, car.ctl, dt, w.statics, true));
      d.stopped = Math.hypot(car.body.vx, car.body.vy) < 0.5 ? d.stopped + dt : 0;
      longest = Math.max(longest, d.stopped);
    }
    // Check before contact resolution could hide a collision.
    const boxes = drivers.map(({ car }) => ({ ...car.body, hl: car.spec.length / 2, hw: car.spec.width / 2 }));
    for (let a = 0; a < boxes.length; a++) for (let b = 0; b < a; b++) assert(!obbVsObb(boxes[a], boxes[b]));
    w.rebuildHashes();
    resolveContacts(w);
    if (south.car.body.y > north.car.body.y + 5) {
      console.log('Spacing', gap, 'passed at', ((i + 1) * dt).toFixed(2), 's, longest stop', longest.toFixed(2), 's');
      passed = true;
      break;
    }
  }
  assert.equal(passed, !blocked);
  if (!blocked) assert(longest < 12, 'avoid a prolonged standstill');
}
for (const gap of [0, 6, 7, 9, 12]) replay(gap);
replay(6, true);
