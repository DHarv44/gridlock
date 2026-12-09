// Weapon timing shared by authority, recoil prediction and presentation. Ammo moves only at load.
import type { WeaponSpec } from '../packs/types';
export const ACTION = { ready: 0, equip: 1, reload: 2, settle: 3 } as const;
export type ActionPhase = (typeof ACTION)[keyof typeof ACTION];
/** [phase, elapsed seconds, total seconds, inventory slot]. */
export type ActionWire = [ActionPhase, number, number, number];
export interface ActionClock { kind: 'equip' | 'reload'; elapsed: number; duration: number; loadAt: number; loaded: boolean }
export const equipTime = (s: WeaponSpec): number => Math.max(0.05, s.handling?.equip ?? 0.25);
export function reloadClock(s: WeaponSpec): ActionClock {
  const duration = Math.max(0.01, s.reload);
  return { kind: 'reload', elapsed: 0, duration, loadAt: duration * Math.max(0.1, Math.min(1, s.handling?.loadAt ?? 1)), loaded: false };
}
export const equipClock = (s: WeaponSpec): ActionClock => ({ kind: 'equip', elapsed: 0, duration: equipTime(s), loadAt: Infinity, loaded: false });
export function actionPhase(a: ActionClock): ActionPhase {
  return a.kind === 'equip' ? ACTION.equip : a.loaded ? ACTION.settle : ACTION.reload;
}
/** Mutates only the clock. A long tick can cross load and completion; load is reported exactly once. */
export function advanceAction(a: ActionClock, dt: number): { load: boolean; done: boolean } {
  if (!Number.isFinite(dt) || dt <= 0) return { load: false, done: false };
  a.elapsed = Math.min(a.duration, a.elapsed + dt);
  const load = a.kind === 'reload' && !a.loaded && a.elapsed + 1e-9 >= a.loadAt;
  if (load) a.loaded = true;
  return { load, done: a.elapsed + 1e-9 >= a.duration };
}
/** Reloads before the transfer may be abandoned by a new trigger press if rounds remain. */
export const canInterruptReload = (a: ActionClock, clip: number): boolean => a.kind === 'reload' && !a.loaded && clip > 0;
export const actionProgress = (a?: ActionWire): number => a ? Math.max(0, Math.min(1, a[1] / Math.max(0.01, a[2]))) : -1;
export function actionLabel(a?: ActionWire): string {
  return !a ? '' : a[0] === ACTION.equip ? 'Readying' : a[0] === ACTION.settle ? 'Chambering' : 'Reloading';
}
