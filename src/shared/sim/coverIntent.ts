// Deliberate shelter is additive to contextual Aim leaning; it never snaps or moves the feet.
import { BTN } from '../protocol';
import { EYE } from './aimRay';
import { type CombatPose, poseDrop } from './combatPose';
import { stepLean, type SolidLine } from './combatLean';
import { HUG_REACH } from './coverLean';

export const COVER = { none: 0, tucked: 1, peeking: 2, blocked: 3 } as const;
export type CoverState = (typeof COVER)[keyof typeof COVER];
export const shelterBlocksFire = (state: CoverState, buttons: number): boolean => state === COVER.tucked && !(buttons & BTN.aim);
export type CoverKind = 'none' | 'low' | 'high';
/** Current forward obstacle, not a promise of protection from all angles or all body regions. */
export function coverKind(x: number, y: number, alt: number, yaw: number, solid: SolidLine): CoverKind {
  if (![x, y, alt, yaw].every(Number.isFinite)) return 'none';
  const bx = x + Math.cos(yaw) * HUG_REACH, by = y + Math.sin(yaw) * HUG_REACH;
  if (solid(x, y, alt + EYE.h, bx, by)) return 'high';
  return solid(x, y, alt + 0.7, bx, by) ? 'low' : 'none';
}
export const shelterRequested = (buttons: number, available = true): boolean =>
  available && !!(buttons & BTN.cover) && !(buttons & (BTN.jump | BTN.sprint));
export const shelterCrouch = (buttons: number, kind: CoverKind): boolean =>
  kind === 'low' && !(buttons & BTN.aim);

export function stepCover(pose: CombatPose, dt: number, buttons: number, available: boolean,
  x: number, y: number, alt: number, yaw: number, solid: SolidLine): { pose: CombatPose; state: CoverState } {
  const disengaging = !!(buttons & BTN.cover) && !!(buttons & (BTN.jump | BTN.sprint));
  const kind = shelterRequested(buttons, available) ? coverKind(x, y, alt, yaw, solid) : 'none';
  const held = kind !== 'none', aimed = !!(buttons & BTN.aim);
  // High cover peeks around an edge; low cover rises only as far as Ctrl/head clearance permits.
  const target = held && !aimed ? { side: 0, hug: 1 }
    : held && kind === 'low' ? { side: 0, hug: 0 } : undefined;
  const next = stepLean(pose, dt, available && !disengaging && (!!(buttons & BTN.steady) || held), x, y, alt, yaw, solid, target);
  if (!held) return { pose: next, state: COVER.none };
  if (!aimed) return { pose: next, state: COVER.tucked };
  const ox = x - Math.sin(yaw) * next.side, oy = y + Math.cos(yaw) * next.side;
  // This is a near-cover cue, not a ballistic hit guarantee. The actual muzzle trace still wins.
  const blocked = solid(ox, oy, alt + 1.2 - poseDrop(next), ox + Math.cos(yaw) * 1.1, oy + Math.sin(yaw) * 1.1);
  return { pose: next, state: blocked ? COVER.blocked : COVER.peeking };
}
