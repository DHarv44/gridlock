// Deterministic runs, for headless checks only (scripts call `deterministic()` before they make a
// room; the server never does). Three things make a live game play out differently each time, however
// the world's seeded Rng is used:
// - The AI's time-sliced work (route and detour searches, parking searches, junction passes, a stopped
//   driver's turn) runs each slice until a wall-clock budget is spent, so a busy machine does less per
//   tick. `aiNow()` is the clock those budgets read: live, the wall clock; in a deterministic run, a
//   clock that moves STEP ms each time it's read, so every slice does the same work every run, however
//   busy the machine is.
// - A few choices draw from Math.random (a ped's first think, the weather's spells). `loose(w)` is
//   that random number: live, Math.random; in a deterministic run, the world's Rng.
// - A vehicle's VIN is a random UUID, and a parked car's angle comes from it (ai/parking.ts
//   parkedAngle). `uuid()`: live, a random one; in a deterministic run, the next of a fixed series.
// Live play is unchanged: one boolean test per read.
import { randomUUID } from 'node:crypto';
import type { World } from './world';

/** Virtual milliseconds one read of the AI's clock costs in a deterministic run. */
const STEP = 0.02;
let fixed = false, virtual = 0, made = 0;

/** From now on in this process, the AI's budgets are fixed work and its loose random numbers come
 *  from the world's Rng (checks: call before the room is made). The VIN series runs on across calls,
 *  so VINs never repeat in one process. */
export function deterministic(on = true): void { fixed = on; virtual = 0; }

/** The clock the AI's time budgets read (ms). */
export const aiNow = (): number => (fixed ? (virtual += STEP) : performance.now());

/** A random number in [0, 1) for a choice outside the world's Rng: seeded in a deterministic run. */
export const loose = (w: World): number => (fixed ? w.rng.next() : Math.random());

/** 32 well-mixed bits of `n` as 8 hex digits. */
const hex = (n: number): string => {
  n = Math.imul(n ^ (n >>> 16), 0x85ebca6b);
  n = Math.imul(n ^ (n >>> 13), 0xc2b2ae35);
  return ((n ^ (n >>> 16)) >>> 0).toString(16).padStart(8, '0');
};

/** A new UUID: random, or in a deterministic run the next of a fixed series (UUID-shaped). */
export function uuid(): string {
  if (!fixed) return randomUUID();
  const n = ++made * 4;
  const h = hex(n) + hex(n + 1) + hex(n + 2) + hex(n + 3);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
