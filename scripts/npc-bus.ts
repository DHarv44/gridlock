import assert from 'node:assert/strict';
import { RULES, pedWith } from '../src/shared/packs';
import { feederRoute } from '../src/shared/world/busRoute';
import { World } from '../src/server/game/world';
import { updateAi } from '../src/server/game/ai/brain';
import { updateVehicles } from '../src/server/game/systems/movement';
import { busEnter, busLeave, busPositions, updateBuses, planBusTrip } from '../src/server/game/systems/buses';
import { trainPositions, updateTrains } from '../src/server/game/systems/trains';
import type { Player } from '../src/server/game/entities';
import { drawTransit } from '../src/client/hud/transitMap';
import { deterministic } from '../src/server/game/determinism';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createCensus } from '../src/server/game/census';
import { inspectEntity } from '../src/server/game/inspection';
import { buildSnapshot } from '../src/server/game/systems/snapshot';
import { freeSeat, seatPed, spawnPed, unseatPed } from '../src/server/game/factory';

const w = new World(RULES.citySeed), line = feederRoute(w.city)!;
assert(line && line.stops.length >= 3);
const rail = w.city.railway!, start = line.stops[0];
const end = rail.stations.find((_, i) => Math.abs(i - line.station) >= 2)!.exits[0];
const rider = spawnPed(w, pedWith('civilian'), start.x, start.y);
rider.ai!.task = 'wander';
rider.commute = { lot: 1, street: w.city.segs[start.road], entrance: end, pullOver: end, curb: end, indoors: false };
planBusTrip(w, rider);
assert(rider.busTrip);
updateBuses(w, 0.01); updateTrains(w, 0.01);
const buses = [...w.vehicles.values()].filter(v => v.feeder);
assert.equal(buses.length, 2);
assert.equal(trainPositions(w).length, 2);
const bus = buses[0];
assert.equal(rider.vehicle, bus.id);
const census = createCensus(w.city, w.seed);
const busActivity = () => inspectEntity(w, census, bus.id)?.rows.find(([label]) => label === 'Activity')?.[1];
assert.equal(busActivity(), 'At a bus stop');
const nextStop = line.stops[1];
const playerPed = spawnPed(w, pedWith('civilian'), nextStop.x, nextStop.y);
const player = { id: 1, pid: playerPed.id, send() {} } as unknown as Player;
playerPed.ai = null;
playerPed.player = player;
w.players.set(player.id, player);
assert(busEnter(w, player, playerPed) && !playerPed.vehicle, 'line up at the next stop');
let rodeBus = false, inspectedMovingBus = false;
const served = new Set<number>();
let laps = 0, at = -1, transferred = false;
for (let i = 0; i < 30 * 750; i++) {
  w.time += 1/30; w.rebuildHashes();
  updateAi(w, 1/30); updateVehicles(w, 1/30); updateBuses(w, 1/30);
  if (!inspectedMovingBus && Math.hypot(bus.body.vx, bus.body.vy) > 2 && bus.feeder!.dwell <= 0) {
    assert.equal(busActivity(), 'Driving');
    inspectedMovingBus = true;
  }
  if (playerPed.vehicle === bus.id && bus.feeder!.next === 2 && bus.feeder!.dwell > 0) {
    busLeave(w, player, playerPed, bus);
    assert(!playerPed.vehicle && playerPed.body.x === line.stops[2].x && playerPed.body.y === line.stops[2].y);
    rodeBus = true;
  }
  transferred ||= !rider.vehicle && !!rider.railTrip;
  if (bus.feeder!.dwell <= 0 || at === bus.feeder!.next) continue;
  at = bus.feeder!.next;
  if (served.has(at)) laps++;
  served.add(at);
  assert(Math.hypot(bus.body.x-line.stops[at].lane.x, bus.body.y-line.stops[at].lane.y) < 5);
  if (laps) break;
}
assert(laps && served.size === line.stops.length, 'completed stops ' + [...served] + ' next ' + bus.feeder!.next + ' at ' + JSON.stringify(bus.body));
assert(transferred, 'the rider continues to the L station after alighting');
assert.deepEqual(busPositions(w)[0], [Math.round(bus.body.x), Math.round(bus.body.y)]);
assert(inspectedMovingBus, 'inspected the bus while its driver was moving');
assert(rodeBus, 'a waiting player boarded and exited at the following stop');
const live = { buses: busPositions(w), trains: trainPositions(w) };
const pins: { x: number; y: number; label: string }[] = [];
const ctx = new Proxy({}, { get: () => () => {} }) as CanvasRenderingContext2D;
drawTransit(ctx, w.city, live, (x, y) => [x, y], false, undefined, pins);
assert.equal(pins.length, line.stops.length + 4);
for (const [x, y] of [...live.buses, ...live.trains]) assert(pins.some(pin => pin.x === x && pin.y === y));
console.log('Feeder loop served all ' + served.size + ' stops, handed a passenger to the L and reported live vehicle positions.');

// Boarding depends on the full simulation, including AI and pedestrian movement.
const dir = mkdtempSync(join(tmpdir(), 'gridlock-transit-'));
process.env.GRIDLOCK_DATA = dir;
process.on('exit', () => rmSync(dir, { recursive: true, force: true }));
const { Room } = await import('../src/server/room');
deterministic();
const room = new Room('NBBZ', RULES.citySeed), city = room.world;
const joined = room.join('Observer', { send() {}, close() {} });
assert(typeof joined !== 'string');
const observer = joined;
room.stop();
observer.god = true;
const stops = feederRoute(city.city)!.stops;
const far = city.city.parking.find(p => stops.every(s => Math.hypot(s.x - p.x, s.y - p.y) > 700))!;
Object.assign(city.peds.get(observer.pid)!.body, { x: far.x, y: far.y });
let occupied: typeof bus | undefined;
for (let i = 0; i < 30 * 120 && !occupied; i++) {
  room.tick();
  occupied = [...city.vehicles.values()].find(v => v.feeder && v.seats.slice(1).some(id => city.peds.get(id)?.resident));
}
const distant = city.peds.get(observer.pid)!;
assert(stops.every(s => Math.hypot(s.x - distant.body.x, s.y - distant.body.y) > 500));
assert(occupied, 'a named resident boarded an offscreen feeder through normal population updates');
assert(freeSeat(occupied, 1) > 0);
seatPed(city, distant, occupied, freeSeat(occupied, 1));
const passengers = occupied.seats.slice(1).filter(id => id && id !== distant.id);
assert(passengers.length > 0);
function countInHud() {
  const snapshot = buildSnapshot(city, observer);
  assert(snapshot.t === 's');
  return snapshot.you.fellowPassengers;
}
assert.equal(countInHud(), passengers.length);
for (const id of passengers) unseatPed(city, city.peds.get(id)!);
assert.equal(countInHud(), 0);
unseatPed(city, distant);
assert.equal(countInHud(), undefined);
console.log('Offscreen feeder picked up a census resident; passenger count excludes the observer and driver.');
