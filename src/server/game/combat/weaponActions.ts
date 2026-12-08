// A reload belongs to the actual held gun, not whichever inventory slot happens to be active later.
import { heldStats, type GunStats } from '../../../shared/weaponParts';
import { actionPhase, advanceAction, equipClock, reloadClock, canInterruptReload, type ActionClock, type ActionWire } from '../../../shared/sim/weaponAction';
import type { Ped, HeldWeapon } from '../entities';
export interface OwnedAction extends ActionClock { owner: HeldWeapon; stats: GunStats; vehicle: number; seat: number }
const usable = (p: Ped): boolean => !p.dead && p.down <= 0 && (p.stagger ?? 0) <= 0;
export function cancelWeaponAction(p: Ped): void { p.weaponAction = undefined; p.reloadT = 0; }
function own(p: Ped, clock: ActionClock): OwnedAction {
  const owner = p.weapons[p.wi];
  return { ...clock, owner, stats: heldStats(owner), vehicle: p.vehicle, seat: p.seat };
}
export function equipWeapon(p: Ped, slot: number): void {
  if (!p.weapons[slot]) return;
  cancelWeaponAction(p); p.wi = slot;
  const a = own(p, equipClock(heldStats(p.weapons[slot])));
  p.weaponAction = a; p.weaponSeen = a.owner;
  p.fireCd = Math.max(p.fireCd, a.duration); // switching never erases an earlier weapon's cooldown
}
export function beginReload(p: Ped): boolean {
  const h = p.weapons[p.wi];
  if (!h || p.weaponAction || p.reloadT > 0 || !usable(p)) return false;
  const s = heldStats(h);
  if (s.kind === 'thrown' || s.clip <= 0 || s.reload <= 0 || h.clip >= s.clip || h.ammo <= 0) return false;
  p.weaponAction = own(p, reloadClock(s)); p.weaponSeen = h;
  p.reloadT = p.weaponAction.duration;
  return true;
}
/** Validates on both timer and trigger paths: death, stun, a new seat, removed gun or changed parts cancel. */
export function validateAction(p: Ped): void {
  const a = p.weaponAction;
  if (a && (!usable(p) || a.owner !== p.weapons[p.wi] || a.stats !== heldStats(a.owner)
    || a.vehicle !== p.vehicle || a.seat !== p.seat || (a.kind === 'reload' && p.reloadT <= 0))) cancelWeaponAction(p);
}
export function interruptReload(p: Ped, newPress: boolean): void {
  validateAction(p);
  if (newPress && p.weaponAction && canInterruptReload(p.weaponAction, p.weapons[p.wi]?.clip ?? 0)) cancelWeaponAction(p);
}
export function tickAction(p: Ped, dt: number): void {
  validateAction(p);
  const h = p.weapons[p.wi];
  // Inventory/shop/forced-seat changes also use the draw gate, even if they bypass the cycle controls.
  if (h && p.weaponSeen && p.weaponSeen !== h && usable(p) && !p.weaponAction) equipWeapon(p, p.wi);
  p.weaponSeen = h;
  const a = p.weaponAction;
  if (!a) { p.reloadT = 0; return; }
  const step = advanceAction(a, dt);
  if (step.load) {
    const n = Math.min(Math.max(0, a.stats.clip - a.owner.clip), Math.max(0, a.owner.ammo));
    a.owner.clip += n; a.owner.ammo -= n;
    // Inserting rounds commits the remaining readying time. A quick swap cannot skip chambering.
    p.fireCd = Math.max(p.fireCd, a.duration - a.elapsed);
  }
  p.reloadT = a.kind === 'reload' ? Math.max(0, a.duration - a.elapsed) : 0;
  if (step.done) cancelWeaponAction(p);
}
export function actionWire(p: Ped | undefined): ActionWire | undefined {
  const a = p?.weaponAction;
  return a && p ? [actionPhase(a), Math.round(a.elapsed * 1000) / 1000, a.duration, p.wi] : undefined;
}
