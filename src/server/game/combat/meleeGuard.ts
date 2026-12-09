// Guarding, dodging and the soft lock with a melee weapon (docs/MELEE.md; the numbers are
// shared/meleeSwing.ts GUARD). Aim held with one in hand raises a guard: a light blow from the front
// is turned aside, a heavy one breaks through. Jump while guarding is a dodge (shared/sim/parkour.ts
// MOVE.dodge): a quick step that blows pass through for its first moments. A player's swing turns
// onto whoever's nearest ahead within reach.
import { meleeCenter, meleeOrigin, meleeClear } from './meleeContact';
import { protectedPlayer } from './damage';
import { angleDiff } from '../../../shared/math';
import { GUARD } from '../../../shared/meleeSwing';
import { WEAPONS } from '../../../shared/packs';
import { DODGE, MOVE } from '../../../shared/sim/parkour';
import type { Ped } from '../entities';
import type { World } from '../world';
import { untouchable } from '../../../shared/kids';

/** A melee weapon (fists too) in hand. */
export function holdsMelee(p: Ped): boolean {
  const h = p.weapons[p.wi];
  return !!h && WEAPONS[h.w]?.kind === 'melee';
}

/** Guard up at `now`: on foot with a melee weapon, Aim held (an NPC: `guardWish`), and not swinging,
 *  rocked, down, mid-move or just broken. */
export function guarding(p: Ped, now: number): boolean {
  if (p.vehicle || p.dead || p.down > 0 || (p.stagger ?? 0) > 0 || p.swing || p.move) return false;
  return (p.player ? !!p.aimHeld : !!p.guardWish) && holdsMelee(p) && now >= (p.guardOffT ?? 0);
}

/** In the first moments of a dodge: blows pass through. */
export const dodging = (p: Ped): boolean => p.move?.k === MOVE.dodge && p.move.t < DODGE.clear;

/** How a blow from `by` meets `o`'s guard: none (not guarding, or from the side or behind), a block
 *  (a light one turned aside) or a break (a heavy one smashes through, and the guard's down a while). */
export function meetGuard(w: World, o: Ped, by: Ped, heavy: boolean): 'none' | 'block' | 'break' {
  if (!guarding(o, w.time)) return 'none';
  const from = Math.atan2(by.body.y - o.body.y, by.body.x - o.body.x);
  if (Math.abs(angleDiff(o.body.angle, from)) > GUARD.arc) return 'none';
  if (!heavy) return 'block';
  o.guardOffT = w.time + GUARD.broken;
  return 'break';
}

/** Where a player's swing goes: onto whoever's nearest ahead (standing, on foot, on their level)
 *  within reach and a little past it, else `aim`. */
export function softLock(w: World, p: Ped, aim: number, reach: number): number {
  if (p.manualAim) return aim;
  let best = aim, score = Infinity;
  const far = reach + GUARD.lockExtra;
  w.pedsNear(p.body.x, p.body.y, far + 1.5, (o) => {
    if (o === p || o.dead || o.down > 0 || o.vehicle || protectedPlayer(w, o, p.id) || untouchable(o.spec) || Math.abs(o.body.alt - p.body.alt) > 1.2) return;
    const at = meleeCenter(w, o), from = meleeOrigin(w, p);
    const dx = at.x - from.x, dy = at.y - from.y, d = Math.hypot(dx, dy);
    if (d > far || d < 0.05) return;
    const a = Math.atan2(dy, dx), off = Math.abs(angleDiff(aim, a));
    if (off > GUARD.lockArc || d + off * 2 >= score) return;
    if (!meleeClear(w, p, o)) return;
    score = d + off * 2; best = a;
  });
  return best;
}
