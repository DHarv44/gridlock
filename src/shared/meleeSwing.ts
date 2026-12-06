// How a melee blow is swung (docs/MELEE.md): wound up, swept through its arc, recovered from,
// each as long as the weapon's weight makes it. A pack can set a weapon's `swing`; left out, it's
// worked out here from how it's held and how long it is. The server times blows by it (server
// combat/melee.ts) and every client poses them by the same numbers (render/pedMesh.ts, fpWeapon.ts).
import type { MeleeSwing, WeaponSpec } from './packs/types';

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** A punch: quick out and back, a short hook across. */
const FIST: MeleeSwing = { windUp: 0.09, active: 0.07, recovery: 0.17, arc: [0.45, -0.3], reach: 1.0, heft: 0.2 };

const cache = new WeakMap<WeaponSpec, MeleeSwing>();

/** A melee weapon's swing: its pack's, or one worked out from its hold and length. */
export function swingOf(spec: WeaponSpec): MeleeSwing {
  let s = cache.get(spec);
  if (s) return s;
  const len = spec.size;
  if (spec.swing) s = spec.swing;
  else if (spec.hold === 'fist' || len <= 0) s = FIST;
  else if (spec.hold === 'two') {
    // Two hands: drawn back over the shoulder, through in a wide flat arc, and it carries on.
    s = { windUp: 0.16 + 0.12 * len, active: 0.1 + 0.06 * len, recovery: 0.22 + 0.2 * len, arc: [1.4, -1.1], reach: 0.8 + len, heft: clamp(0.35 + len * 0.5, 0.3, 1), cleave: true };
  } else if (len < 0.35) {
    // A short blade: a stab, straight in.
    s = { windUp: 0.1, active: 0.07, recovery: 0.2, arc: [0.2, -0.2], reach: 0.8 + len, heft: 0.15 };
  } else {
    s = { windUp: 0.12 + 0.15 * len, active: 0.08 + 0.08 * len, recovery: 0.16 + 0.22 * len, arc: [1.1, -0.9], reach: 0.75 + len, heft: clamp(len * 0.7, 0.15, 0.8), cleave: len >= 0.55 };
  }
  cache.set(spec, s);
  return s;
}

/** A heavy swing (the trigger held through the wind-up): wound up this much longer (a share of the
 *  light one's), harder, a touch further and wider, and slower to recover from. */
export const HEAVY = { windUp: 1.1, damage: 1.7, reach: 0.12, arc: 1.15, recovery: 1.35 } as const;
/** The trigger held this long into the wind-up makes it a heavy swing (s; a tap is a light one). */
export const HEAVY_HOLD = 0.14;

/** A swing's timeline: wind-up, active and recovery (s), light or heavy. */
export interface SwingTimes { windUp: number; active: number; recovery: number }

export function swingTimes(s: MeleeSwing, heavy: boolean): SwingTimes {
  return heavy
    ? { windUp: s.windUp * (1 + HEAVY.windUp), active: s.active, recovery: s.recovery * HEAVY.recovery }
    : { windUp: s.windUp, active: s.active, recovery: s.recovery };
}

/** How a blow rocks who it lands on: 0 a flinch, 1 a stagger, 2 knocked down. A heavy swing with
 *  some weight floors them, as does a combo's finisher; a heavy punch or anything weighty staggers. */
export const REACT = { flinch: 0, stagger: 1, down: 2, blocked: 3 } as const;

/** A guard (Aim held with a melee weapon: server combat/meleeGuard.ts). It turns a light blow
 *  coming from within `arc` (rad) of where you face aside: a `chip` of the damage, and the attacker
 *  is thrown back `recoil` s. A heavy blow breaks it: a stagger, `breakDamage` of the damage, and no
 *  guard for `broken` s. Guarding, you move at `pace`. A player's swing turns onto whoever's nearest
 *  ahead, within `lockArc` (rad) of the aim and `lockExtra` (m) past the weapon's reach. */
export const GUARD = { arc: 1.2, chip: 0.15, recoil: 0.35, broken: 0.9, breakDamage: 0.6, pace: 0.6, lockArc: 0.7, lockExtra: 0.8 } as const;
export function reactionOf(s: MeleeSwing, heavy: boolean, finisher: boolean): number {
  if (finisher || (heavy && s.heft >= 0.3)) return REACT.down;
  if (heavy || s.heft >= 0.5) return REACT.stagger;
  return REACT.flinch;
}

/** How far through its pose a blow is when it's wound up, and when the arc's through. */
export const LOADED = 0.28, THROUGH = 0.6;

/** How far through a blow's pose a swing is at `at` s in (0..1; past its end, null): the wind-up
 *  draws it back to LOADED, the arc carries it through the front to THROUGH, the recovery follows
 *  through (the keyframes in render/meleePose.ts and render/fpSwing.ts). A throw's (no wind-up)
 *  goes straight through. */
export function blowProgress(t: SwingTimes, at: number): number | null {
  const total = t.windUp + t.active + t.recovery;
  if (at >= total) return null;
  if (t.windUp <= 0) return at / total;
  const p = swingPhase(t, at);
  return p.phase === 'windUp' ? LOADED * p.k : p.phase === 'active' ? LOADED + (THROUGH - LOADED) * p.k : THROUGH + (1 - THROUGH) * p.k;
}

/** A wind-up that grew heavy part way (at `from.t` s in, `from.u` through its pose) carries on from
 *  where it got to, reaching LOADED as the longer wind-up ends, rather than jumping back. */
export function grownProgress(t: SwingTimes, at: number, from: { u: number; t: number } | null | undefined): number | null {
  if (!from || at >= t.windUp) return blowProgress(t, at);
  return from.u + (LOADED - from.u) * Math.min(1, Math.max(0, (at - from.t) / Math.max(1e-3, t.windUp - from.t)));
}

/** Where a swing is at `t` s in: 'windUp', 'active' (`k` 0..1 through the arc), 'recovery' or 'done'. */
export function swingPhase(t: SwingTimes, at: number): { phase: 'windUp' | 'active' | 'recovery' | 'done'; k: number } {
  if (at < t.windUp) return { phase: 'windUp', k: at / t.windUp };
  if (at < t.windUp + t.active) return { phase: 'active', k: (at - t.windUp) / t.active };
  if (at < t.windUp + t.active + t.recovery) return { phase: 'recovery', k: (at - t.windUp - t.active) / t.recovery };
  return { phase: 'done', k: 1 };
}
