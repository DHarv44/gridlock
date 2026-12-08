// Server-owned lean. The camera and hit proxies consume this same pose, never a camera-only offset.
import { stanceOf } from '../../../shared/sim/combatStance';
import { type CombatPose } from '../../../shared/sim/combatPose';
import { stepCover, coverKind, shelterRequested, shelterCrouch, COVER } from '../../../shared/sim/coverIntent';
import { BTN } from '../../../shared/protocol';
import { coverLean, type Lean, NO_LEAN } from '../../../shared/sim/coverLean';
import { solidHit } from './shotObstacles';
import type { Ped } from '../entities';
import type { World } from '../world';

export function poseOf(p: Ped): CombatPose {
  if (p.dead || p.down > 0 || p.vehicle || p.move || p.sitAt) return { crouch: 0, side: 0, hug: 0 };
  return { crouch: stanceOf(p), side: p.coverSide ?? 0, hug: p.coverHug ?? 0 };
}
export const blockedBy = (w: World) => (x: number, y: number, z: number, bx: number, by: number) =>
  solidHit(w, x, y, z + w.statics.groundAt(x, y), bx - x, by - y, 0) !== null;

export function coverWantsCrouch(w: World, p: Ped, buttons: number, available: boolean): boolean {
  return shelterRequested(buttons, available) && shelterCrouch(buttons,
    coverKind(p.body.x, p.body.y, p.body.alt, p.aim, blockedBy(w)));
}
export function updateLean(w: World, p: Ped, dt: number, on: boolean, buttons = on ? BTN.steady | BTN.aim : 0): void {
  const available = !p.dead && !p.vehicle && p.down <= 0 && !p.move && !p.sitAt;
  const out = stepCover(poseOf(p), dt, buttons, available && (on || !!(buttons & BTN.cover)),
    p.body.x, p.body.y, p.body.alt, p.aim, blockedBy(w));
  p.coverSide = out.pose.side; p.coverHug = out.pose.hug; p.coverState = available ? out.state : COVER.none;
}
/** Legacy call sites need the side and a cover fraction; no independent easing. */
export function leanOf(w: World, p: Ped): Lean {
  if (!p.player || p.vehicle || p.dead || p.down > 0 || p.move || p.sitAt) return NO_LEAN;
  if (p.coverSide !== undefined) return { side: p.coverSide, hug: p.coverHug ?? 0 };
  if (!p.steady) return NO_LEAN;
  const z = p.body.alt + 1.2 - stanceOf(p) * 0.55, blocked = blockedBy(w);
  return coverLean(p.body.x, p.body.y, p.aim, (x, y, bx, by) => blocked(x, y, z, bx, by));
}
