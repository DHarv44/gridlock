// Inputs are numbered by the client, but only server simulation ticks grant time to execute them.
import { type InputMsg, INPUT_HISTORY, TICK_HZ } from '../../../shared/protocol';
import { AIM_PITCH } from '../../../shared/sim/aimRay';
import type { Player } from '../entities';

/** Brief gaps wait for actual inputs; longer silence uses neutral controls (players.ts). */
export const HOLD_INPUT_TICKS = 8;
function trim(pl: Player, keep: number): void {
  const excess = pl.queue.length - keep;
  if (excess <= 0) return;
  pl.queue.splice(0, excess);
  pl.dropped = (pl.dropped ?? 0) + excess;
}
const MAX_CATCHUP_STEPS = 2;
const MAX_CREDIT = (HOLD_INPUT_TICKS + 1) / TICK_HZ;
interface Budget { credit: number; received: number }
const budgets = new WeakMap<Player, Budget>();
const budget = (pl: Player): Budget => {
  let b = budgets.get(pl);
  if (!b) { b = { credit: 0, received: pl.ack }; budgets.set(pl, b); }
  return b;
};

/** The untrusted network boundary. Replays, out-of-order sequences and malformed rows earn no
 *  time and never enter the queue. Server-side scripts can still enqueue trusted inputs directly. */
export function enqueueInputs(pl: Player, raw: unknown): void {
  if (!Array.isArray(raw)) return;
  const b = budget(pl), clamp = (v: number) => Math.max(-1, Math.min(1, v));
  for (const row of raw.slice(-TICK_HZ)) {
    if (!Array.isArray(row) || (row.length !== 8 && row.length !== 9 && row.length !== 11)
      || !row.every((v) => typeof v === 'number' && Number.isFinite(v))) continue;
    const i = row as InputMsg, seq = i[0];
    if (!Number.isSafeInteger(seq) || seq <= Math.max(b.received, pl.ack)) continue;
    b.received = seq;
    const clean: InputMsg = [seq, clamp(i[1]), clamp(i[2]), clamp(i[3]), clamp(i[4]), i[5], i[6] | 0, i[7] | 0,
      Math.max(-AIM_PITCH, Math.min(AIM_PITCH, i[8] ?? 0))];
    if (i.length === 11 && Number.isSafeInteger(i[9]) && Number.isSafeInteger(i[10])) { clean[9] = i[9]; clean[10] = i[10]; }
    pl.queue.push(clean);
  }
  trim(pl, INPUT_HISTORY);
}

/** One timestep of credit per server tick, never per message. A short delayed burst can catch up
 *  at two steps per tick, but not beyond time actually held. When the room itself is late, keep inputs
 *  for outstanding simulation ticks too. Those ticks grant no credit until actually run. */
export function inputSteps(pl: Player, dt: number, pendingTicks = 0): number {
  const b = budget(pl);
  b.credit = Math.min(MAX_CREDIT, b.credit + dt);
  const earned = Math.floor((b.credit + 1e-9) / dt);
  const keep = earned + pendingTicks + 2;
  trim(pl, keep);
  const n = pl.queue.length;
  const count = Math.min(earned, n > 2 ? MAX_CATCHUP_STEPS : Math.min(1, n));
  b.credit = Math.max(0, b.credit - count * dt);
  return count;
}

/** Neutral/coasting simulation spends the same budget as a real input, not free extra time. */
export function spendIdleInput(pl: Player, dt: number): void {
  const b = budget(pl);
  b.credit = Math.max(0, b.credit - dt);
}

/** Death/custody cannot bank extra movement for respawning. Sequence history stays intact. */
export function resetInputBudget(pl: Player): void { budget(pl).credit = 0; }
