// Throwing (a weapon of kind 'thrown': grenades, molotovs, dynamite). On foot a player holds the
// trigger to aim and lets go to throw; a fused one's fuse runs from the moment they start (cooking),
// and held past it, it goes off in the hand. NPCs, and anyone in a vehicle, throw on the pull. A throw
// leaves the hand and goes as far as was asked (Ped.throwAt, the client's aim; for an NPC, its
// target), within the weapon's range, in a lob (shared/sim/lob.ts).
import type { WeaponSpec } from '../../../shared/packs';
import { launchLob } from '../../../shared/sim/lob';
import { throwRelease } from '../../../shared/sim/throwRelease';
import { flightWorld } from '../../../shared/sim/flightTrace';
import { shotTargets } from './shotTargets';
import { poseOf } from './lean';
import type { Ped } from '../entities';
import type { World } from '../world';

/** What the trigger does with a thrown weapon this tick: -1 not a held throw (fire as usual), null
 *  nothing yet (readying, or can't), else let go now after holding it this long (s). `spec` is what
 *  the ped has out (fire.ts activeWeapon). */
export function readyThrow(w: World, p: Ped, prev: boolean, spec: WeaponSpec | undefined): number | null {
  const cook = p.cook;
  const held = !!spec && spec.kind === 'thrown' && !!p.player && !p.vehicle;
  // Put away, knocked down or in a car: the pin goes back in.
  if (cook && (!held || cook.wi !== p.wi || cook.owner !== p.weapons[p.wi] || p.dead || p.down > 0 || (p.stagger ?? 0) > 0)) p.cook = undefined;
  if (!held) return -1;
  if (p.cook) {
    const t = w.time - p.cook.since;
    const fuse = spec.projectile?.fuse ?? 0;
    // Let go, or held past the fuse: it goes (from the hand, where it is).
    if (!p.trigger || (fuse > 0 && t >= fuse)) { p.cook = undefined; return t; }
    return null;
  }
  if (!p.dead && !p.weaponAction && p.trigger && !prev && p.fireCd <= 0 && p.reloadT <= 0 && p.down <= 0 && !((p.stagger ?? 0) > 0) && (p.weapons[p.wi]?.clip ?? 0) > 0) {
    p.cook = { wi: p.wi, since: w.time, owner: p.weapons[p.wi] };
  }
  return null;
}

/** A thrown weapon spent: the next one comes straight to hand (no reload), or there are none left. */
export function nextToHand(p: Ped): boolean {
  const h = p.weapons[p.wi];
  if (h.clip > 0) return true;
  if (h.ammo <= 0) return false;
  h.ammo--; h.clip++;
  return true;
}

/** How a lob leaves: from the hand (unless a wall's between it and you), at the speed that lands it
 *  where it was aimed; `held` seconds already off its fuse. Held the whole fuse, it's dropped where
 *  it is. */
export function lobStart(w: World, p: Ped, x: number, y: number, angle: number, spec: WeaponSpec, held: number, muzzleZ = p.body.alt + 1.4): {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; fuse: number;
} {
  const pr = spec.projectile!;
  const world = flightWorld(w.statics, r => shotTargets(w, p, r.x, r.y, r.dx, r.dy, p.vehicle));
  const target = p.player || !p.ai ? undefined : (w.peds.get(p.ai.target) ?? w.vehicles.get(p.ai.target))?.body;
  const asked = p.player ? (p.throwAt ?? 0) * spec.range : target ? Math.hypot(target.x - p.body.x, target.y - p.body.y) : 0;
  const fuse = pr.fuse ? Math.max(0, pr.fuse - Math.max(0, held)) : 0;
  const expired = !!pr.fuse && fuse <= 0;
  if (!p.vehicle) return { ...throwRelease({ x: p.body.x, y: p.body.y, alt: p.body.alt, angle, pose: poseOf(p) }, asked, spec.range, world, expired), fuse };
  const v = expired ? { vx: 0, vy: 0, vz: 0 } : launchLob(angle, asked, spec.range);
  return { x, y, z: muzzleZ, ...v, fuse };
}
