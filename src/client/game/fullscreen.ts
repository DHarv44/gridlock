// Fullscreen is session state. The browser remains authoritative when the user leaves it.
interface BrowserKeyboard { lock(keys: string[]): Promise<void>; unlock(): void }
const keyboard = () => (navigator as Navigator & { keyboard?: BrowserKeyboard }).keyboard;
let session = 0;
let approved = false;
let pending = false;
let reason = '';
export const fullscreenOn = () => typeof document !== 'undefined' && !!document.fullscreenElement;
export const fullscreenKeysAllowed = () => fullscreenOn() && approved;
export const fullscreenText = () => pending ? 'Changing…' : fullscreenOn() ? (reason || 'On') : (reason || 'Off');

export function menuKeys(): void {
  if (fullscreenKeysAllowed()) {
    void keyboard()?.lock(['Escape']).catch(() => {
      if (fullscreenOn()) { approved = false; reason = 'On · browser controls Esc'; }
    });
  } else keyboard()?.unlock?.();
}

export async function setFullscreen(on: boolean): Promise<void> {
  if (pending || on === fullscreenOn()) return;
  const current = ++session;
  reason = ''; pending = true;
  try {
    if (!on) { await document.exitFullscreen(); return; }
    await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    const api = keyboard();
    // Some browsers can resolve lock() even when the site's explicit permission is denied.
    const permission = await navigator.permissions?.query({ name: 'keyboard-lock' as PermissionName }).catch(() => undefined);
    if (current !== session || !fullscreenOn()) return;
    if (!api?.lock || permission?.state === 'denied') { reason = 'On · browser controls Esc'; return; }
    await api.lock(['Escape']);
    approved = current === session && fullscreenOn();
  } catch {
    if (current === session) reason = fullscreenOn() ? 'On · browser controls Esc' : 'Unavailable';
  } finally { pending = false; }
}

if (typeof document !== 'undefined' && document.addEventListener) {
  document.addEventListener('fullscreenchange', () => {
    if (!fullscreenOn()) { ++session; approved = false; reason = ''; keyboard()?.unlock?.(); }
  });
}
