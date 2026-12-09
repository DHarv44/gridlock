// Network inputs cannot buy simulation time. Exercise the actual Room.onMessage/player path.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { InputMsg } from '../src/shared/protocol';

const dir = mkdtempSync(join(tmpdir(), 'gridlock-input-budget-'));
process.env.GRIDLOCK_DATA = dir;
const { Room } = await import('../src/server/room');
const { RULES } = await import('../src/shared/packs');
const { Mode, TICK_HZ, MAX_RECOVERY_TICKS } = await import('../src/shared/protocol');
const { processPlayers } = await import('../src/server/game/systems/players');
const { HOLD_INPUT_TICKS, resetInputBudget } = await import('../src/server/game/systems/inputBudget');
const room = new Room('INPT', RULES.citySeed);
room.stop();
try {
  let snapshots = 0;
  const pl = room.join('Input Test', { send(packet) {
    if (JSON.parse(packet).t === 's') snapshots++;
  }, close() {} });
  assert.ok(typeof pl !== 'string');
  room.stop();
  const w = room.world, p = w.peds.get(pl.pid)!, origin = { ...p.body }, dt = 1 / TICK_HZ;
  let seq = 0;
  const input = (id = ++seq, move = 1): InputMsg => [id, move, 0, 0, 0, 0, 0, -1];
  const send = (i: InputMsg[]) => room.onMessage(pl, { t: 'in', i });
  const step = () => processPlayers(w, dt);
  const elapsed = () => 1000 - p.fireCd;
  const reset = () => {
    resetInputBudget(pl); pl.queue.length = 0; pl.starved = 0;
    p.fireCd = 1000; Object.assign(p.body, origin);
  };
  reset(); send([input()]); step();
  const normal = { movement: p.body.x - origin.x, time: elapsed() };
  reset(); send(Array.from({ length: 30 }, () => input())); step();
  assert.ok(Math.abs(elapsed() - dt) < 1e-9, 'a full batch gets only one earned timestep');
  assert.ok(Math.abs(p.body.x - origin.x - normal.movement) < 1e-8);
  console.log(`PASS batch: movement ${normal.movement.toFixed(3)} m; timers ${elapsed().toFixed(3)} s, not 28 steps`);

  reset();
  const repeated = input();
  send(Array.from({ length: 30 }, () => repeated));
  assert.equal(pl.queue.length, 1, 'duplicates within a batch are rejected');
  step(); send([repeated]);
  assert.equal(pl.queue.length, 0, 'replaying an acknowledged input is rejected');
  const future = input(seq + 3); seq += 3;
  send([future, input(seq - 1), future]);
  assert.equal(pl.queue.length, 1, 'out-of-order and repeated pending inputs are rejected');
  step();
  for (const value of [0, -1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1]) {
    send([input(value)]);
    assert.equal(pl.queue.length, 0, `invalid sequence ${value} rejected`);
  }
  for (const raw of [null, {}, [null], [[++seq, 0]], [[++seq, 0, 0, 0, 0, 'bad', 0, -1]]]) {
    room.onMessage(pl, { t: 'in', i: raw } as never);
    assert.equal(pl.queue.length, 0);
  }
  send([input()]); step();
  assert.ok(pl.ack > future[0], 'junk does not block a later valid input');
  console.log('PASS replay, pending duplicates, ordering and malformed-input rejection');

  reset();
  for (let tick = 0; tick < 300; tick++) {
    // Multiple fresh, correctly numbered messages per tick still earn only server time.
    for (let message = 0; message < 3; message++) send(Array.from({ length: 30 }, () => input()));
    step();
    assert.ok(elapsed() <= (tick + 1) * dt + 1e-7);
    assert.ok(pl.queue.length <= 2, 'floods do not build a permanently delayed control queue');
    Object.assign(p.body, origin);
  }
  assert.ok(Math.abs(elapsed() - 300 * dt) < 1e-7);
  console.log('PASS sustained flood: 27,000 fresh inputs cannot exceed 10 seconds of simulation');

  reset();
  for (let tick = 0; tick < 6; tick++) step();
  assert.equal(elapsed(), 0, 'brief input gaps hold the player instead of guessing');
  send(Array.from({ length: 7 }, () => input()));
  step();
  assert.ok(Math.abs(elapsed() - 2 * dt) < 1e-8, 'earned delayed inputs catch up two at a time');
  for (let tick = 0; tick < 12; tick++) {
    const before = elapsed();
    send([input()]); step();
    assert.ok(elapsed() - before <= 2 * dt + 1e-8);
    assert.ok(elapsed() <= (8 + tick) * dt + 1e-8);
  }
  assert.ok(pl.queue.length <= 2);
  console.log('PASS ordinary jitter: short delays catch up without exceeding elapsed server time');

  reset();
  for (let tick = 0; tick < 90; tick++) step();
  assert.ok(Math.abs(elapsed() - (90 - HOLD_INPUT_TICKS) * dt) < 1e-7);
  for (let tick = 0; tick < 20; tick++) {
    send(Array.from({ length: 30 }, () => input())); step();
    assert.ok(elapsed() <= (91 + tick) * dt + 1e-7, 'coasting and real inputs share one time budget');
  }
  reset();
  for (let tick = 0; tick < 8; tick++) step();
  pl.mode = Mode.Dead; p.dead = true; pl.respawnT = Infinity;
  for (let tick = 0; tick < 20; tick++) { send([input()]); step(); }
  pl.mode = Mode.Foot; p.dead = false; p.fireCd = 1000;
  send(Array.from({ length: 30 }, () => input())); step();
  assert.ok(Math.abs(elapsed() - dt) < 1e-8, 'death does not bank catch-up movement');
  console.log('PASS long silence, neutral simulation and respawn budget reset');

  // A 900 ms server stall with controls still arriving at 30 Hz. Drive the
  // stopped room's actual timer callback one turn at a time, without sleeping.
  reset();
  const clock = room as unknown as { lastT: number; acc: number; frame(): void };
  const backlog = Array.from({ length: 27 }, () => input());
  send(backlog);
  clock.acc = 0;
  clock.lastT = performance.now() - 901;
  for (const row of backlog) {
    clock.frame();
    assert.equal(pl.ack, row[0], 'each overdue tick consumes the next input in sequence');
  }
  assert.equal(pl.queue.length, 0);
  assert.ok(Math.abs(elapsed() - 27 * dt) < 1e-7);
  // Two slow ticks in a row must not force clients to wait for both.
  const schedule = room as unknown as { tickCount: number; lastSnapshotAt: number; lastSnapshotTick: number };
  if (schedule.tickCount % 2) { clock.acc = 250; clock.frame(); }
  schedule.lastSnapshotTick = schedule.tickCount;
  schedule.lastSnapshotAt = performance.now() - 150;
  clock.acc = 250;
  snapshots = 0;
  clock.frame();
  assert.equal(snapshots, 1, 'overdue state goes out even on the intervening tick');
  // Anchor the clock right before the next snapshot phase to model fast recovery.
  const previous = w.traceStep;
  w.traceStep = (_, step) => {
    if (step === 'Trailer movement') schedule.lastSnapshotAt = performance.now();
  };
  clock.frame();
  w.traceStep = previous;
  assert.equal(snapshots, 1, 'no duplicate burst on the next fast turn');
  clock.lastT = performance.now() - 60_000;
  clock.frame();
  assert.ok(clock.acc < MAX_RECOVERY_TICKS * 1000 / TICK_HZ, 'a suspended process cannot build an unbounded backlog');
  console.log('PASS server stall: 27 inputs in order over 27 separate simulation turns');
} finally {
  room.stop(); rmSync(dir, { recursive: true, force: true });
}
