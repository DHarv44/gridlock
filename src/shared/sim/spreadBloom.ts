// A gun's spread grows as you keep firing and as you move, and settles back once you stop: the
// server widens a player's shots by it (server combat/fire.ts), and the client opens the crosshair
// by the same amount (hud/crosshair.ts). `heat` is 0..1.

/** Each shot adds this much heat (a full magazine of an automatic soon reaches the most). */
const PER_SHOT = 0.22;
/** Heat falls away at this rate (1/s), once this long (s) has passed since the last shot. */
const COOL = 1.6, HOLD = 0.2;
/** At full heat the spread is this many times wider again (1 + this). */
const HOT = 1.4;
/** Running flat out widens it this much more (1 + this), less for slower movement. */
const MOVING = 0.7;

export interface Bloom { heat: number; since: number }

export const newBloom = (): Bloom => ({ heat: 0, since: 1 });

/** A shot fired: the heat goes up (a slow, heavy gun's shot counts for more than one of a hose). */
export function bloomShot(b: Bloom, rate: number): void {
  b.heat = Math.min(1, b.heat + PER_SHOT * Math.min(2, Math.max(0.6, 6 / Math.max(1, rate))));
  b.since = 0;
}

/** Time passing: the heat cools once you've stopped firing. */
export function bloomCool(b: Bloom, dt: number): void {
  b.since += dt;
  if (b.since > HOLD) b.heat = Math.max(0, b.heat - COOL * dt);
}

/** How many times the weapon's own spread a shot gets: `speed` how fast you're moving (m/s), `run`
 *  your running pace. */
export function bloomSpread(b: Bloom, speed: number, run: number): number {
  return (1 + HOT * b.heat) * (1 + MOVING * Math.min(1, speed / Math.max(1, run)));
}
