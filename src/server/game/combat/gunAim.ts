// Where each bullet of a trigger pull goes (the gunplay pass, shared/sim/recoil.ts): in the gun's
// cone around where it's aimed. The shooter's recoil climbs and drifts it; a player aiming at eye
// level has that in their aim already (their view climbed: client game/ownRecoil.ts), anyone else
// has it put in here. An NPC's skill pulls against the climb, and they miss as their archetype's
// `accuracy` says: a wider cone and a wobble on every shot.
import { inCone, newRecoil, pelletSpread, recoilOf, recoilShot, spreadCone } from '../../../shared/sim/recoil';
import type { GunStats } from '../../../shared/weaponParts';
import type { Ped } from '../entities';
import type { World } from '../world';

/** An NPC's missing share (1 - accuracy) widens the cone this many times over; every NPC's shot
 *  wobbles up to this much wide (rad) times (their missing share + a share every NPC has: nobody
 *  shoots like a player aiming down their sights); their skill pulls this share of the recoil back down. */
const NPC_SPREAD = 2, NPC_WOBBLE = 0.063, NPC_SHAKE = 0.7, NPC_PULL = 0.8;
/** Fired level (the top-down view, NPCs), a climbing muzzle throws shots this share of it wide. */
const CLIMB_WIDE = 0.5;

/** One bullet: its way around (rad) and, aimed at eye level, its pitch (rad, + down). */
export interface Bullet { yaw: number; pitch?: number }

/** The bullets of one pull of the trigger, `aim` the way it's aimed (`pitch` at eye level);
 *  `mounted` a vehicle's own gun (no recoil of the shooter's). Adds the shot's recoil after. */
export function bullets(w: World, p: Ped, spec: GunStats, aim: number, pitch: number | undefined, mounted: boolean, pitchInView = pitch !== undefined): Bullet[] {
  const rc = recoilOf(spec);
  const r = p.recoil ??= newRecoil();
  const miss = p.player ? 0 : 1 - p.spec.accuracy;
  // At eye level a player's view climbed with each shot, and the aim they sent with it.
  const inAim = p.player && pitchInView;
  const felt = mounted || inAim ? 0 : p.player ? 1 : 1 - NPC_PULL * p.spec.accuracy;
  const aimed = !!(p.aimHeld || p.steady);
  const cone = (mounted ? spec.spread : spreadCone(r, rc, Math.hypot(p.body.vx, p.body.vy), p.spec.runSpeed, aimed)) * (1 + NPC_SPREAD * miss)
    + (p.player ? 0 : NPC_WOBBLE * (NPC_SHAKE + miss)) + r.up * felt * CLIMB_WIDE;
  const at = inCone(cone, w.rng.next(), w.rng.next());
  const yaw = aim + r.side * felt + at.across;
  const pellets = spec.pellets ?? 1, spread = pelletSpread(spec);
  const out: Bullet[] = [];
  for (let k = 0; k < pellets; k++) {
    const q = spread ? inCone(spread, w.rng.next(), w.rng.next()) : { across: 0, up: 0 };
    out.push({ yaw: yaw + q.across, pitch: pitch === undefined ? undefined : pitch - at.up - q.up });
  }
  if (!mounted) recoilShot(r, rc, spec.rate, w.rng.next() * 2 - 1);
  return out;
}
