// A gun's recoil and spread (the gunplay pass): every shot climbs the aim (and drifts it a little
// aside, mostly the same way each time), which settles back at the gun's own rate; and a shot lands
// in a small cone around where it's aimed, wider with sustained fire and on the move, tightest aimed
// and standing still. The numbers are the weapon's (WeaponSpec.recoil, in the packs).
// At eye level a player's own view climbs (client game/ownRecoil.ts), so the aim they send already
// carries it; otherwise (NPCs, the top-down view) the server turns the drift and climb into the shot
// (server combat/fire.ts). Both open the cone from the same heat; the crosshair shows it.
import type { WeaponRecoil } from '../packs/types';

export interface Recoil {
  /** How far the aim's climbed (rad, + up) and drifted (rad, + right) and not yet settled back. */
  up: number;
  side: number;
  /** Sustained fire, 0..1, and seconds since the last shot. */
  heat: number;
  since: number;
}

export const newRecoil = (): Recoil => ({ up: 0, side: 0, heat: 0, since: 1 });

/** Each shot adds this much heat (a slow, heavy gun's shot counts for more than one of a hose). */
const PER_SHOT = 0.22;
/** Heat falls away at this rate (1/s), once this long (s) has passed since the last shot. */
const COOL = 1.6, HOLD = 0.2;
/** The most the aim climbs, however long you hold the trigger (rad). */
const MAX_UP = 0.35;
/** The drift's random share: each shot's is the gun's own, this much either way of it. */
const DRIFT_RANDOM = 0.35;
/** The aim starts settling back this long (s) after a shot: a gun fired faster than that climbs on. */
const SETTLE_AFTER = 0.1;
/** On top of the gun's own rate, a long climb comes back this much quicker the further it went (1/s):
 *  a held burst's settled in about half a second, not as long as it took to climb. */
const RETURN = 3;
/** Sideways it settles this share as fast as it does climbing. */
const SIDE_RECOVER = 0.6;
/** Slower than this (m/s) is standing still. */
const STILL = 0.3;

/** A gun's recoil (with its parts: shared/weaponParts.ts); one without its own (a vehicle's mounted
 *  gun): its `spread` the cone, no kick. */
export function recoilOf(spec: { spread: number; recoil?: WeaponRecoil; pellets?: number }): WeaponRecoil {
  if (spec.recoil) return spec.recoil;
  const cone = pelletSpread(spec) ? 0 : spec.spread;
  return { kick: 0, drift: 0, recover: 1, cone, bloom: cone, move: 1.5, hip: 1 };
}

/** How far each of a shotgun's pellets strays around where the shot went (its `spread`); a single
 *  bullet goes where the shot does. */
export const pelletSpread = (spec: { spread: number; pellets?: number }): number => ((spec.pellets ?? 1) > 1 ? spec.spread : 0);

/** A shot fired: the aim climbs and drifts, the heat rises. `rand` -1..1, the drift's random share. */
export function recoilShot(r: Recoil, rc: WeaponRecoil, rate: number, rand: number): void {
  r.up = Math.min(MAX_UP, r.up + rc.kick);
  r.side += rc.drift * (1 + DRIFT_RANDOM * rand);
  r.heat = Math.min(1, r.heat + PER_SHOT * Math.min(2, Math.max(0.6, 6 / Math.max(1, rate))));
  r.since = 0;
}

/** Time passing: once you're not firing flat out, the aim settles back toward where it was and the
 *  heat cools. */
export function recoilCool(r: Recoil, rc: WeaponRecoil, dt: number): void {
  const was = r.since;
  r.since += dt;
  if (r.since > HOLD) r.heat = Math.max(0, r.heat - COOL * Math.min(dt, r.since - HOLD));
  // Held on the trigger the climb builds: it starts back down a beat after each shot.
  dt = Math.max(0, Math.min(dt, r.since - Math.max(was, SETTLE_AFTER)));
  r.up = Math.max(0, r.up - (rc.recover + r.up * RETURN) * dt);
  const s = (rc.recover * SIDE_RECOVER + Math.abs(r.side) * RETURN) * dt;
  r.side = r.side > 0 ? Math.max(0, r.side - s) : Math.min(0, r.side + s);
}

/** The cone a shot lands in (rad, its radius): `speed` how fast you're moving (m/s), `run` your
 *  running pace, `aimed` Aim held (else from the hip). */
export function spreadCone(r: Recoil, rc: WeaponRecoil, speed: number, run: number, aimed: boolean): number {
  const moving = speed < STILL ? 0 : Math.min(1, speed / Math.max(1, run));
  return (rc.cone + rc.bloom * r.heat) * (1 + (rc.move - 1) * moving) * (aimed ? 1 : rc.hip);
}

/** A point in a cone of radius `cone`, evenly over it (`u`, `v` 0..1): across (+ right) and up. */
export function inCone(cone: number, u: number, v: number): { across: number; up: number } {
  const d = cone * Math.sqrt(u), a = v * Math.PI * 2;
  return { across: d * Math.cos(a), up: d * Math.sin(a) };
}
