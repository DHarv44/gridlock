// Helping a knocked-over robot back onto its wheels (a sidewalk robot, PedArchetype.rover, on its
// side: the action at it, systems/roverChat.ts). Not a snap: the helper crouches, gets hold of it and
// heaves it upright over HELP_S seconds, stepping up to it first if they're a step off, then standing
// there. Every client in sight
// plays both from FX.Lift (helper, robot, how long: client game/righting.ts). Only at the end is it
// back on its wheels (systems/unit404.ts helpUp, its thanks), and it carries on with what it was
// doing. A hit or a knock on the helper, or the robot wrecked or gone, calls it off (FX.Lift with 0):
// it's left lying as it was.
import { dist } from '../../../shared/math';
import { FX, LIFT_CLOSE } from '../../../shared/protocol';
import { footPace } from '../../../shared/sim/physics';
import type { Ped, Player } from '../entities';
import type { World } from '../world';
import { stepPedBody } from './movement';
import { helpUp } from './unit404';

/** How long it takes (s). */
export const HELP_S = 1.8;
/** Farther from it than this (m), you've let go. */
const REACH = 3.5;
/** Held down this long past the end (s), so it doesn't right itself first. */
const SPARE = 0.5;

/** Who's helping which robot up, since when. */
const lifts = new WeakMap<Player, { robot: number; start: number }>();
/** Whether this player is in the helping interaction (stance prediction and snapshots). */
export const isRighting = (pl: Player): boolean => lifts.has(pl);

/** Till when each robot being helped up is someone's (the helper gone, it's free again after). */
const held = new WeakMap<Ped, number>();

/** `pl` (their ped `you`) sets about helping robot `p` up, unless they or it are busy. */
export function startRighting(w: World, pl: Player, you: Ped, p: Ped): void {
  if (lifts.has(pl) || (held.get(p) ?? 0) > w.time || you.down > 0 || p.dead) return;
  lifts.set(pl, { robot: p.id, start: w.time });
  held.set(p, w.time + HELP_S + SPARE);
  p.down = Math.max(p.down, HELP_S + SPARE);
  w.emit(FX.Lift, you.id, p.id, Math.round(HELP_S * 1000));
}

/** Each of a player's inputs on foot: true while they're helping a robot up (they stand there, no
 *  shooting), and it's done once the time's up. */
export function righting(w: World, pl: Player, p: Ped, dt: number): boolean {
  const l = lifts.get(pl);
  if (!l) return false;
  const r = w.peds.get(l.robot);
  if (!r || r.dead || p.dead || p.down > 0 || p.vehicle || p.lastHitT > l.start || dist(p.body.x, p.body.y, r.body.x, r.body.y) > REACH) {
    lifts.delete(pl);
    if (r) held.delete(r);
    w.emit(FX.Lift, p.id, l.robot, 0);
    return false;
  }
  const left = l.start + HELP_S - w.time;
  if (left <= 0) {
    lifts.delete(pl);
    held.delete(r);
    helpUp(w, pl, r);
    return false;
  }
  r.down = Math.max(r.down, left + SPARE);
  // Up to it if they're a step off (as the client walks them in: game/game.ts), then still; facing it.
  const dx = r.body.x - p.body.x, dy = r.body.y - p.body.y, d = Math.hypot(dx, dy);
  const step = d > LIFT_CLOSE;
  p.ctl.mx = step ? dx / d : 0; p.ctl.my = step ? dy / d : 0;
  p.trigger = false;
  stepPedBody(w, p, dt, footPace(p.spec.runSpeed, false, false));
  p.body.angle = Math.atan2(dy, dx);
  return true;
}
