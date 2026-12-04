// The cast who shoot alongside you from your car (a `doors` step's `shooters`): riding with you and
// in range of the truck, they lean out with their gun and put a round at its back doors every second
// or so, as steady as their kind's accuracy (they miss plenty). Their hits count like yours.
import { weaponIndex } from '../../../../shared/packs';
import { DT } from '../../../../shared/sim/physics';
import { tickWeapon, tryFire } from '../../combat/fire';
import type { Ped, Vehicle } from '../../entities';
import { giveWeapon } from '../../factory';
import type { World } from '../../world';
import { actorPed, hostPed, type Run } from '../run';

/** In range (m) of the truck's back to shoot at it; how long between shots (s): this, and up to `GAP_RAND` more. */
const RANGE = 38, GAP = 0.7, GAP_RAND = 0.9;

export interface Shooter { actor: string; weapon: string }

/** Takes up `weapon` (given them with a few magazines if they've not got it). */
function arm(p: Ped, weapon: string): boolean {
  const w = weaponIndex(weapon);
  if (w < 0) return false;
  let k = p.weapons.findIndex((h) => h.w === w);
  if (k < 0) { giveWeapon(p, w, 60); k = p.weapons.findIndex((h) => h.w === w); }
  if (k < 0) return false;
  p.wi = k;
  return true;
}

/** Each tick of the step: every shooter riding with you aims at `truck`'s back doors and fires now and then. */
export function shootAlong(w: World, run: Run, shooters: readonly Shooter[] | undefined, truck: Vehicle): void {
  const me = hostPed(w, run);
  run.s.nextShot ??= {};
  const next = run.s.nextShot as Record<string, number>;
  for (const s of shooters ?? []) {
    const p = actorPed(w, run, s.actor);
    if (!p || p.dead) continue;
    tickWeapon(p, DT);
    const c = Math.cos(truck.body.angle), sn = Math.sin(truck.body.angle), back = truck.spec.length / 2;
    const tx = truck.body.x - c * back, ty = truck.body.y - sn * back;
    const near = !!me?.vehicle && p.vehicle === me.vehicle && Math.hypot(tx - p.body.x, ty - p.body.y) < RANGE;
    if (!near || !arm(p, s.weapon)) { p.trigger = false; p.aimHeld = false; tryFire(w, p); continue; }
    p.aim = Math.atan2(ty - p.body.y, tx - p.body.x);
    p.aimHeld = true;
    // One pull of the trigger at a time (a pistol fires once a pull): pressed for a tick, then let go.
    const due = w.time >= (next[s.actor] ?? 0);
    p.trigger = due;
    if (due) next[s.actor] = w.time + GAP + w.rng.next() * GAP_RAND;
    tryFire(w, p);
  }
}

/** The step's over: guns down. */
export function stopShooting(w: World, run: Run, shooters: readonly Shooter[] | undefined): void {
  for (const s of shooters ?? []) {
    const p = actorPed(w, run, s.actor);
    if (p) { p.trigger = false; p.aimHeld = false; }
  }
  delete run.s.nextShot;
}
