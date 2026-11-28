// Observe a default Bayhaven station, ride a full out-and-back cycle, and track
// carriage identities and residents through the same systems used by a room.
import assert from 'node:assert/strict';
import { LEVEL_BAND } from '../src/shared/world/levels';
import { RULES, pedWith } from '../src/shared/packs';
import { World } from '../src/server/game/world';
import { seatPed, spawnPed } from '../src/server/game/factory';
import { createCensus } from '../src/server/game/census';
import { ResidentPool } from '../src/server/game/residentPool';
import { fellowPassengers, planRailTrip, updateTrains } from '../src/server/game/systems/trains';
import { updateAi } from '../src/server/game/ai/brain';

const w = new World(RULES.citySeed), rail = w.city.railway!;
const census = createCensus(w.city, w.seed);
const pool = new ResidentPool(w, census);
const exit = rail.stations[0].exits[0];
const observer = spawnPed(w, pedWith('civilian'), exit.x, exit.y);
w.players.set(1, { pid: observer.id } as never);
observer.ai = null;
const tick = () => { w.time += 0.1; updateTrains(w, 0.1); };
tick();
pool.stationTraffic();
const rider = [...w.peds.values()].find(p => p.railTrip?.from === 0);
assert(rider?.resident, 'a station near the observer attracts a named census resident');
const trip = rider.railTrip!;
const cars = [...w.vehicles.values()].filter(v => v.spec.movement === 'rail').slice(0, rail.spec.cars);
// At an intermediate stop the next train is outbound. A rider going back to the
// first station must wait for the inbound consist (or for the return service).
const middle = rail.stations[1].exits[0];
const inboundRider = spawnPed(w, pedWith('civilian'), middle.x, middle.y);
inboundRider.commute = { lot: 0, entrance: exit, curb: exit, pullOver: exit, street: w.city.segs[0], indoors: false };
planRailTrip(w, inboundRider);
assert.equal(inboundRider.railTrip?.to, 0);
inboundRider.ai!.task = 'wander';
let boardedInbound = false;
seatPed(w, observer, cars[cars.length - 1], 1);
assert.equal(fellowPassengers(w, cars[0]), 0);
const poses = cars.map(car => ({ angle: car.body.angle, x: car.body.x, y: car.body.y }));
let boarded = false, alighted = false, outbound = false, inbound = false, returned = false;
for (let i = 0; i < 20000; i++) {
  tick();
  if (inboundRider.vehicle && !boardedInbound) {
    const car = w.vehicles.get(inboundRider.vehicle)!;
    assert(Math.abs((rail.axis === 'v' ? car.body.y : car.body.x - rail.strip * LEVEL_BAND) - rail.stations[1].a) < 35);
    assert(!cars.includes(car) || inbound, 'inbound rider skips the outbound service');
    boardedInbound = true;
  }
  for (const [k, car] of cars.entries()) assert.equal(car.body.angle, poses[k].angle);
  if (rider.vehicle) {
    assert(rider.seat > 0);
    if (!boarded) {
      assert.equal(fellowPassengers(w, cars[cars.length - 1]), 1);
      updateAi(w, 0.1);
      assert(rider.vehicle, 'passenger remains seated in an automated carriage');
    }
    boarded = true;
  } else if (boarded && !alighted) {
    assert(rail.stations[trip.to].exits.some(e => Math.hypot(e.x - rider.body.x, e.y - rider.body.y) < 0.1));
    assert(rider.commute && !rider.railTrip, 'resident resumes the last walk to their scheduled building');
    alighted = true;
  }
  const b = cars[0].body, speed = rail.axis === 'v' ? b.vy : b.vx;
  outbound ||= speed > 1;
  inbound ||= outbound && speed < -1;
  if (inbound && speed === 0 && Math.hypot(b.x - poses[0].x, b.y - poses[0].y) < 0.1) { returned = true; break; }
}
assert(boarded && alighted && returned && boardedInbound);
console.log('Observed L station, named passenger boarding and exit, full terminal round trip with fixed carriage headings passed.');
