// One release point and initial velocity for preview and authority; the hand never skips cover.
import { HAND_Z, HAND_SIDE, launchLob, type LobWorld, type LobBody } from './lob';
import { poseDrop, type CombatPose, NEUTRAL_POSE } from './combatPose';
export interface ThrowFrom { x: number; y: number; alt: number; angle: number; pose?: CombatPose }
export const HAND_FORWARD = 0.42;
export function throwRelease(from: ThrowFrom, dist: number, range: number, world: LobWorld, expired = false): LobBody {
  const p = from.pose ?? NEUTRAL_POSE, c = Math.cos(from.angle), s = Math.sin(from.angle);
  const z = from.alt + HAND_Z - poseDrop(p), g = world.groundAt(from.x, from.y);
  const dx = c * HAND_FORWARD - s * (HAND_SIDE + p.side), dy = s * HAND_FORWARD + c * (HAND_SIDE + p.side);
  const t = world.sweep ? world.sweep({ x: from.x, y: from.y, z: z + g, dx, dy, dz: 0 })?.t
    : world.raycast(from.x, from.y, from.x + dx, from.y + dy, z)?.t;
  const k = t === undefined ? 1 : Math.max(0, t - 0.01 / Math.max(0.01, Math.hypot(dx, dy)));
  const x = from.x + dx * k, y = from.y + dy * k;
  const v = expired ? { vx: 0, vy: 0, vz: 0 } : launchLob(from.angle, dist, range, HAND_Z - poseDrop(p));
  return { x, y, z: z + g - world.groundAt(x, y), ...v };
}
