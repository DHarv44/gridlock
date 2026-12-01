// Accelerated room soak. Snapshots are built and serialized, then discarded before transport.
import { copyFileSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TICK_HZ } from '../src/shared/protocol';
import { Rng } from '../src/shared/rng';
import { MAP_SIZE } from '../src/shared/world/cityTypes';

const minutes = Number(process.argv[2] ?? 10);
const scenario = process.argv[3] ?? 'quiet';
if (!Number.isSafeInteger(minutes) || minutes < 1) throw new Error('Supply a positive whole number of minutes.');
if (!['quiet', 'busy', 'ride'].includes(scenario)) throw new Error('Choose quiet, busy or ride.');
const budget = 1000 / TICK_HZ;
const dir = mkdtempSync(join(tmpdir(), 'gridlock-perf-'));
process.env.GRIDLOCK_DATA = dir;
try {
  const rng = new Rng(1337);
  Math.random = () => rng.next();
  let seed = 1337;
  const checkpoint = process.argv[4];
  if (checkpoint) {
    copyFileSync(checkpoint, join(dir, 'room-PERF.json'));
    const { savedUniverse, loadRoom } = await import('../src/server/persist');
    const universe = savedUniverse('PERF');
    if (!universe) throw new Error('The checkpoint must be a room save from the current save version.');
    const { installUniverse } = await import('../src/shared/packs');
    const { loadUniverse } = await import('../src/universes');
    installUniverse(await loadUniverse(universe));
    const save = loadRoom('PERF');
    if (!save || !Number.isSafeInteger(save.seed)) throw new Error('Missing or invalid city seed in the checkpoint.');
    seed = save.seed;
  }
  const { Room } = await import('../src/server/room');
  const room = new Room('PERF', seed);
  const w = room.world;
  const joinObserver = (name: string) => {
    const player = room.join(name, { send() {}, close() {} });
    if (typeof player === 'string') throw new Error(player);
    return w.peds.get(player.pid)!;
  };
  const rider = joinObserver('Hospital');
  if (scenario !== 'quiet') {
    for (const [i, [x, y]] of [[.3, .42], [.74, .3]].entries()) {
      const observer = joinObserver('District ' + (i + 2));
      const n = w.map.nearestNode(MAP_SIZE * x, MAP_SIZE * y);
      observer.body.x = n.x + n.wv / 2 + 1;
      observer.body.y = n.y + n.wh / 2 + 1;
    }
  }
  room.stop();
  const { freeSeat, seatPed } = await import('../src/server/game/factory');
  let rideDistance = 0;
  let busPosition: { x: number; y: number } | undefined;
  const trackRide = () => {
    if (!busPosition) {
      const bus = [...w.vehicles.values()].find(v => v.feeder && freeSeat(v, 1) >= 1);
      if (!bus) throw new Error('The ride scenario requires an active feeder bus with a passenger seat.');
      seatPed(w, rider, bus, freeSeat(bus, 1));
      busPosition = { x: bus.body.x, y: bus.body.y };
    } else if (rider.vehicle) {
      const pos = w.pedPos(rider);
      rideDistance += Math.hypot(pos.x - busPosition.x, pos.y - busPosition.y);
      busPosition.x = pos.x; busPosition.y = pos.y;
    }
  };
  const totals = new Map<string, { ms: number; worst: number; over: number }>();
  let last = 0, largest = '', largestMs = 0;
  const mark = (phase: string) => {
    const now = performance.now(), ms = now - last;
    last = now;
    let stats = totals.get(phase);
    if (!stats) { stats = { ms: 0, worst: 0, over: 0 }; totals.set(phase, stats); }
    stats.ms += ms;
    stats.worst = Math.max(stats.worst, ms);
    if (ms > largestMs) { largestMs = ms; largest = phase; }
  };
  console.log('minute,mean_ms,p95_ms,p99_ms,worst_ms,ticks_over_budget,heap_MiB,peds,vehicles,worst_tick_phase,phase_ms,registered_vehicles,save_KiB');
  for (let minute = 1; minute <= minutes; minute++) {
    const samples: number[] = [];
    let worst = 0, worstPhase = '', worstPhaseMs = 0;
    for (let i = 0; i < TICK_HZ * 60; i++) {
      const start = performance.now();
      last = start;
      largestMs = 0;
      room.tick(mark);
      const ms = performance.now() - start;
      if (scenario === 'ride') trackRide();
      samples.push(ms);
      if (ms > budget) totals.get(largest)!.over++;
      if (ms > worst) { worst = ms; worstPhase = largest; worstPhaseMs = largestMs; }
    }
    samples.sort((a, b) => a - b);
    let registered = 0;
    for (const _ of w.registry.registrations()) registered++;
    const saveBytes = statSync(join(dir, 'room-PERF.json'), { throwIfNoEntry: false })?.size;
    global.gc?.();
    const mean = samples.reduce((sum, v) => sum + v, 0) / samples.length;
    const percentile = (p: number) => samples[Math.ceil(samples.length * p) - 1].toFixed(2);
    console.log([minute, mean.toFixed(2), percentile(.95), percentile(.99), worst.toFixed(1),
      samples.filter(v => v > budget).length, Math.round(process.memoryUsage().heapUsed / 1048576),
      w.peds.size, w.vehicles.size, worstPhase, worstPhaseMs.toFixed(1), registered,
      saveBytes === undefined ? '' : Math.round(saveBytes / 1024)].join(','));
  }
  if (scenario === 'ride') console.log('Feeder bus distance (metres),' + Math.round(rideDistance));
  console.log('phase,mean_ms_per_tick,worst_ms,largest_phase_on_over_budget_ticks');
  for (const [phase, stats] of [...totals].sort((a, b) => b[1].ms - a[1].ms)) {
    console.log([phase, (stats.ms / (minutes * TICK_HZ * 60)).toFixed(3), stats.worst.toFixed(1), stats.over].join(','));
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
