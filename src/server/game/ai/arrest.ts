// The police making an arrest on foot: up to a wanted player, cuffing them once they're still (or
// dragging them out of a stopped car first). Wanted enough to be shot at, or pointing a gun at the
// officer, it's a fight instead (tasks.ts attack, ai/combat.ts).
import { WEAPONS } from '../../../shared/packs';
import { Mode } from '../../../shared/protocol';
import type { Ped } from '../entities';
import type { World } from '../world';
import { reachDist } from './doors';
import { draggable, dragOut, stopped } from './dragOut';
import { moveToward, setTask } from './tasks';

/** A gun pointed this near (m) and they come in shooting, not with cuffs. */
const DRAWN_ON = 25;

/** On foot with a gun up (aiming or firing). */
function drawsOn(t: Ped): boolean {
  const h = t.weapons[t.wi];
  return !t.vehicle && !!h && (!!t.aimHeld || t.trigger) && WEAPONS[h.w].kind !== 'melee';
}

export function arrest(w: World, p: Ped, dt: number): boolean {
  const ai = p.ai!;
  const t = w.peds.get(ai.target);
  const pl = t?.player;
  if (!t || !pl || t.dead || pl.wanted === 0 || pl.mode >= Mode.Dead) return true;
  const pos = w.pedPos(t);
  const { d, sameFloor } = reachDist(p.body.x, p.body.y, pos.x, pos.y);
  p.trigger = false;
  if (d > 100) return true;
  if (pl.lethal || (drawsOn(t) && d < DRAWN_ON)) { setTask(p, 'attack', t.id); return false; }
  const reach = t.vehicle ? (w.vehicles.get(t.vehicle)?.spec.width ?? 2) / 2 + 1.6 : 1.5;
  if (d > reach || !sameFloor || w.statics.raycast(p.body.x, p.body.y, pos.x, pos.y, 1.2)) { moveToward(w, p, pos.x, pos.y, p.spec.runSpeed, dt); return false; }
  p.ctl.mx = 0; p.ctl.my = 0;
  p.aim = Math.atan2(pos.y - p.body.y, pos.x - p.body.x);
  const tv = t.vehicle ? w.vehicles.get(t.vehicle) : undefined;
  const slow = tv ? stopped(tv) : Math.hypot(t.body.vx, t.body.vy) < 2.6;
  if (!slow) { ai.workT = 0; return false; }
  // At the door of a car that's stopped: drag them out onto the road (ai/dragOut.ts), then cuff
  // them there. One they can't be got out of: wait them out.
  const car = draggable(w, t);
  if (car) { dragOut(w, p, t, car, dt); return false; }
  pl.bustT += dt * 2; // decays at 1x in the player system
  return false;
}
