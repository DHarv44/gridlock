// Throwing (a weapon of kind 'thrown': grenades, molotovs, dynamite). On foot a player holds the
// trigger to aim and lets go to throw; a fused one's fuse runs from the moment they start (cooking),
// and held past it, it goes off in the hand. NPCs, and anyone in a vehicle, throw on the pull. A throw
// leaves the hand and goes as far as was asked (Ped.throwAt, the client's aim; for an NPC, its
// target), within the weapon's range, in a lob (shared/sim/lob.ts).
import type { WeaponSpec } from '../../../shared/packs';
import { handAt, HAND_Z, launchLob } from '../../../shared/sim/lob';
import type { Ped } from '../entities';
import type { World } from '../world';

/** What the trigger does with a thrown weapon this tick: -1 not a held throw (fire as usual), null
 *  nothing yet (readying, or can't), else let go now after holding it this long (s). `spec` is what
 *  the ped has out (fire.ts activeWeapon). */
export function readyThrow(w: World, p: Ped, prev: boolean, spec: WeaponSpec | undefined): number | null {
  const cook = p.cook;
  const held = !!spec && spec.kind === 'thrown' && !!p.player && !p.vehicle;
  // Put away, knocked down or in a car: the pin goes back in.
  if (cook && (!held || cook.wi !== p.wi || p.dead || p.down > 0 || (p.stagger ?? 0) > 0)) p.cook = undefined;
  if (!held) return -1;
  if (p.cook) {
    const t = w.time - p.cook.since;
    const fuse = spec.projectile?.fuse ?? 0;
    // Let go, or held past the fuse: it goes (from the hand, where it is).
    if (!p.trigger || (fuse > 0 && t >= fuse)) { p.cook = undefined; return t; }
    return null;
  }
  if (p.trigger && !prev && p.fireCd <= 0 && p.reloadT <= 0 && p.down <= 0 && !((p.stagger ?? 0) > 0) && (p.weapons[p.wi]?.clip ?? 0) > 0) {
    p.cook = { wi: p.wi, since: w.time };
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
export function lobStart(w: World, p: Ped, x: number, y: number, angle: number, spec: WeaponSpec, held: number): {
  x: number; y: number; z: number; vx: number; vy: number; vz: number; fuse: number;
} {
  const pr = spec.projectile!;
  const hand = p.vehicle ? { x, y } : handAt(x, y, angle);
  const from = w.statics.raycast(x, y, hand.x, hand.y, HAND_Z) ? { x, y } : hand;
  const target = p.player || !p.ai ? undefined : (w.peds.get(p.ai.target) ?? w.vehicles.get(p.ai.target))?.body;
  const asked = p.player ? (p.throwAt ?? 0) * spec.range : target ? Math.hypot(target.x - x, target.y - y) : 0;
  const fuse = pr.fuse ? Math.max(0, pr.fuse - Math.max(0, held)) : 0;
  const v = pr.fuse && fuse <= 0 ? { vx: 0, vy: 0, vz: 0 } : launchLob(angle, asked, spec.range);
  return { ...from, z: HAND_Z, ...v, fuse };
}
