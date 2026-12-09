// One-time migration inside the existing Custom map; unrelated controls are never reset.
import type { ActionDef } from './controls';
export const COMBAT_KEYS_VERSION = '_ctrlCrouch';
const CTRL = ['ControlLeft', 'ControlRight'];
export function migrateCombatBindings(saved: Record<string, string[]>, defs: readonly ActionDef[]): boolean {
  if (saved[COMBAT_KEYS_VERSION]?.[0] === '1') return false;
  const bound = (id: string): string[] => Array.isArray(saved[id]) ? saved[id].filter(k => typeof k === 'string' && !!k) : [];
  const oldFire = bound('fire');
  if (Array.isArray(saved.fire)) saved.fire = oldFire.filter(k => !CTRL.includes(k));
  // A Ctrl-only fire map gets left click unless that would steal another custom action.
  if (oldFire.length && !saved.fire?.length && !defs.some(d => d.id !== 'fire' && bound(d.id).includes('Mouse0'))) saved.fire = ['Mouse0'];
  const crouch = bound('crouch');
  if (!Array.isArray(saved.crouch) || crouch.length === 1 && crouch[0] === 'KeyC') {
    saved.crouch = CTRL.filter(k => !defs.some(d => d.id !== 'crouch' && (d.context === 'foot' || d.context === 'any') && bound(d.id).includes(k)));
  }
  saved[COMBAT_KEYS_VERSION] = ['1'];
  return true;
}
