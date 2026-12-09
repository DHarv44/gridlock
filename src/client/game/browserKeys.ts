// Temporary browser-safe crouch fallback. Never mutate the user's saved bindings.
import { ACTIONS, type Action, type Bindings } from './controls';
export const ctrlCode = (code: string): boolean => code === 'ControlLeft' || code === 'ControlRight';
export function safeCrouchKey(bindings: Bindings): string | null {
  const keys = bindings.keys('crouch');
  if (!keys.some(ctrlCode)) return null;
  const ownSafe = keys.find(k => k && !/^(Control|Alt|Meta|Shift)/.test(k));
  if (ownSafe) return ownSafe;
  return ['KeyJ', 'KeyK', 'KeyN', 'CapsLock'].find(k => !ACTIONS.some(a => a.id !== 'crouch' && bindings.keys(a.id).includes(k))) ?? null;
}
export function gameActions(bindings: Bindings, code: string, captured: boolean, toggle = true): Action[] {
  const actions = bindings.actionsFor(code);
  if (captured) return actions;
  if (ctrlCode(code) && !toggle) return actions.filter(a => a !== 'crouch');
  return code === safeCrouchKey(bindings) ? [...new Set<Action>([...actions, 'crouch'])] : actions;
}
export function gameKeys(bindings: Bindings, action: Action, captured: boolean, toggle = true): string[] {
  const keys = bindings.keys(action);
  if (action !== 'crouch' || captured || !keys.some(ctrlCode)) return keys;
  const fallback = safeCrouchKey(bindings);
  return [...new Set([...keys.filter(k => toggle || !ctrlCode(k)), ...(fallback ? [fallback] : [])])];
}
export function editableTarget(target: EventTarget | null): boolean {
  const e = target as HTMLElement | null;
  return !!e && (e.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName ?? '') || !!e.closest?.('[contenteditable="true"], [role="textbox"]'));
}
