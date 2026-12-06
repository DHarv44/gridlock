// Shared by both settings menus. Keep the choice for this session even when storage is blocked.
const KEY = 'gridlock.mirrorReflections';
const listeners = new Set<(enabled: boolean) => void>();
let enabled = true;
try { enabled = localStorage.getItem(KEY) !== 'off'; } catch { /* use the default */ }

export const MIRROR_LABEL = 'Mirror reflections';
export const MIRROR_ABOUT = 'Show the road behind you in vehicle mirrors. Off skips every mirror view at every graphics quality.';
export const mirrorReflections = () => enabled;

export function setMirrorReflections(on: boolean): void {
  if (on === enabled) return;
  enabled = on;
  try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* session only */ }
  for (const update of listeners) update(on);
}

export function onMirrorReflections(update: (on: boolean) => void): () => void {
  listeners.add(update);
  update(enabled);
  return () => { listeners.delete(update); };
}
