// Explicit fullscreen keyboard capture, scoped to one game session, never the lobby.
import { ACTIONS, keyName } from '../game/controls';
import { editableTarget, safeCrouchKey } from '../game/browserKeys';
import { KeyboardCapture } from '../game/keyboardCapture';
import { crouchToggle } from '../game/accessSettings';
import type { Input } from '../game/input';
interface KeyboardAPI { lock(codes: string[]): Promise<void>; unlock(): void }
export class KeyboardMode {
  readonly capture: KeyboardCapture;
  private node = document.createElement('div');
  private status = document.createElement('span');
  private button = document.createElement('button');
  private events = new AbortController();
  private disposed = false;
  private lastLabel = '';
  constructor(private input: Input, private playing: () => boolean) {
    const keyboard = (navigator as Navigator & { keyboard?: KeyboardAPI }).keyboard;
    this.capture = new KeyboardCapture({
      supported: () => !!(isSecureContext && typeof keyboard?.lock === 'function' && typeof keyboard?.unlock === 'function' && typeof document.documentElement.requestFullscreen === 'function'),
      fullscreen: () => !!document.fullscreenElement,
      playable: () => this.playing() && input.enabled && !input.wantsCursor() && !input.capture && !input.pad.capture
        && !document.hidden && document.hasFocus() && !editableTarget(document.activeElement),
      codes: () => ACTIONS.flatMap(a => input.bindings.keys(a.id)),
      enterFullscreen: () => document.documentElement.requestFullscreen({ navigationUI: 'hide' }),
      lock: keys => keyboard!.lock(keys), unlock: () => keyboard?.unlock?.(),
      clear: () => { input.release(); input.pad.release(); },
    });
    input.keyboardCaptured = () => this.capture.active;
    input.onInputAvailability = () => { this.capture.sync(); this.update(); };
    this.node.className = 'keyboard-mode'; this.node.setAttribute('role', 'status');
    this.button.type = 'button'; this.button.dataset.keyboardCapture = '';
    this.button.addEventListener('click', () => {
      // Drop button focus before testing playability; no automatic permission requests on focus.
      this.request();
    });
    this.node.append(this.status, this.button); document.body.append(this.node);
    const signal = this.events.signal;
    for (const name of ['blur', 'pagehide']) window.addEventListener(name, () => { this.capture.suspend(); this.update(); }, { signal });
    for (const name of ['fullscreenchange', 'visibilitychange', 'focusin']) document.addEventListener(name, () => { this.capture.sync(); this.update(); }, { signal });
    window.addEventListener('focus', () => { this.capture.sync(); this.update(); }, { signal });
    // Escape always remains a browser escape gesture, even in top-down without pointer lock.
    window.addEventListener('keydown', e => { if (e.code === 'Escape') this.capture.suspend(); }, { capture: true, signal });
    try {
      void navigator.permissions?.query({ name: 'keyboard-lock' as PermissionName }).then(p => {
        if (this.disposed) return;
        p.addEventListener('change', () => { if (p.state === 'denied') this.capture.revoke(); this.update(); }, { signal });
      }).catch(() => {});
    } catch { /* permission query is optional; lock() still decides */ }
    this.update();
  }
  /** Called from an explicit menu/button click after the pause menu closes. */
  request(): void {
    (document.activeElement as HTMLElement | null)?.blur?.();
    void this.capture.request().finally(() => this.update()); this.update();
  }
  update(): void {
    if (this.disposed) return;
    this.capture.sync();
    const active = this.capture.active, state = this.capture.state, safe = safeCrouchKey(this.input.bindings);
    const key = safe ? keyName(safe) : null;
    const fallback = key ? (crouchToggle() ? ` Tap and release Ctrl, or ${key}, to toggle crouch. Holding Ctrl with W can close the tab.` : ` Hold ${key} to crouch; Ctrl hold needs capture.`) : ' Browser shortcuts are not captured.';
    const label = active ? 'Keyboard capture on · Esc exits fullscreen'
      : (state === 'denied' ? 'Keyboard capture was not allowed.' : state === 'requesting' ? 'Requesting fullscreen keyboard capture…'
      : state === 'unavailable' ? 'Keyboard capture unavailable.' : 'Keyboard capture off.') + fallback;
    if (label !== this.lastLabel) { this.status.textContent = label; this.lastLabel = label; }
    this.node.dataset.active = String(active);
    this.node.hidden = !!this.input.touch?.active;
    this.button.hidden = active || state === 'unavailable';
    this.button.disabled = this.capture.busy || !this.playing() || !this.input.enabled || this.input.wantsCursor();
    this.button.textContent = document.fullscreenElement ? 'Resume keyboard capture' : 'Protected fullscreen';
    this.button.title = 'Captures gameplay-key shortcuts in supported browsers. Allow the browser permission. Escape, Tab and system shortcuts are not locked.';
  }
  dispose(): void {
    this.disposed = true; this.events.abort(); this.capture.dispose(); this.node.remove();
    this.input.keyboardCaptured = () => false; this.input.onInputAvailability = () => {};
  }
}
