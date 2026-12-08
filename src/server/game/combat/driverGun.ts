// At the wheel, one hand's on it: only a one-handed weapon comes out (shared/sim/firingArc.ts
// oneHandOnly). Getting into the driver's seat holding something two-handed (a long gun, a bat)
// swaps it for the best one-handed gun you carry, else your fists; getting out, or over into a
// passenger's seat, gives back what you held when you got in, if you still have it. Changing
// weapon at the wheel passes over the two-handed ones (systems/players.ts).
import { cancelWeaponAction } from './weaponActions';
import { WEAPONS, type VehicleSpec } from '../../../shared/packs';
import { firesFromSeat, oneHandOnly, twoHanded } from '../../../shared/sim/firingArc';
import type { Ped } from '../entities';

/** Can `p`, in seat `seat` of `spec` (none: on foot), take up their weapon `i`? */
export function canTakeUp(p: Ped, i: number, spec: VehicleSpec | undefined, seat: number): boolean {
  const h = p.weapons[i];
  return !!h && !(spec && oneHandOnly(spec, seat) && twoHanded(WEAPONS[h.w]));
}

/** Sat down in seat `seat` of `spec`: at the wheel with something two-handed, swap it out. */
export function sitWith(p: Ped, spec: VehicleSpec, seat: number): void {
  cancelWeaponAction(p);
  const h = p.weapons[p.wi];
  if (!h || canTakeUp(p, p.wi, spec, seat)) return;
  p.heldOnEntry = h.w;
  // The best one-handed gun with rounds left (the last carried is the best, as switchFromEmpty
  // picks), else whatever one-handed thing there is: fists at the least.
  let best = -1;
  for (let i = p.weapons.length - 1; i >= 0 && best < 0; i--) {
    const g = p.weapons[i], s = WEAPONS[g.w];
    if (firesFromSeat(s, seat, spec) && (s.clip === 0 || g.clip + g.ammo > 0)) best = i;
  }
  if (best < 0) best = p.weapons.findIndex((g) => WEAPONS[g.w].hold === 'fist');
  if (best < 0) best = p.weapons.findIndex((_, i) => canTakeUp(p, i, spec, seat));
  if (best >= 0 && best !== p.wi) { p.wi = best; p.reloadT = 0; }
}

/** Out of the seat (or moving seats): back to what was held getting in, if it's still carried. */
export function standWith(p: Ped): void {
  cancelWeaponAction(p);
  const was = p.heldOnEntry;
  if (was === undefined) return;
  p.heldOnEntry = undefined;
  const i = p.weapons.findIndex((g) => g.w === was);
  if (i >= 0 && i !== p.wi) { p.wi = i; p.reloadT = 0; }
}
