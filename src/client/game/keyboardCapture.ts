// A bounded, explicit browser-capture session. No lock-all request and no Escape capture.
export type CaptureState = 'windowed' | 'available' | 'requesting' | 'active' | 'suspended' | 'unavailable' | 'denied';
export interface CaptureHost {
  supported(): boolean;
  fullscreen(): boolean;
  playable(): boolean;
  codes(): string[];
  enterFullscreen(): Promise<void>;
  lock(codes: string[]): Promise<void>;
  unlock(): void;
  clear(): void;
}
/** Capture physical game keys, including W's Ctrl/Shift combinations, but retain browser/OS exits.
 *  Modifiers alone need no capture; registering KeyW includes its modifier combinations. */
export function captureCodes(keys: Iterable<string>): string[] {
  const excluded = /^(Escape|Tab|F4|F11|(?:Alt|Meta|Control|Shift)(?:Left|Right))$/;
  return [...new Set([...keys, 'KeyW', ...Array.from({ length: 10 }, (_, i) => `Digit${i}`)])]
    .filter(k => !excluded.test(k) && /^(Key[A-Z]|Digit[0-9]|Arrow(?:Up|Down|Left|Right)|Numpad\w+|F\d{1,2}|Space|Enter|Backspace|Delete|Insert|Home|End|PageUp|PageDown|CapsLock|Backslash|BracketLeft|BracketRight|Comma|Period|Slash|Semicolon|Quote|Backquote|Minus|Equal)$/.test(k)).sort();
}

export class KeyboardCapture {
  state: CaptureState = 'windowed';
  wanted = false;
  private epoch = 0;
  private pending = false;
  private registered = false;
  private signature = '';
  constructor(private host: CaptureHost) { this.sync(); }
  get active(): boolean { return this.state === 'active' && this.host.fullscreen() && this.host.playable(); }
  get busy(): boolean { return this.pending; }

  /** Only a user gesture calls this. Start both requests before awaiting either: fullscreen
   *  consumes transient activation. A fulfilled lock promise alone is not protected gameplay. */
  async request(): Promise<void> {
    if (this.pending || !this.host.playable()) return;
    this.wanted = true;
    if (!this.host.supported()) { this.state = 'unavailable'; return; }
    const token = ++this.epoch;
    this.pending = true; this.state = 'requesting'; this.host.clear();
    const codes = captureCodes(this.host.codes());
    try {
      // Convert synchronous exceptions into rejections too; always observe both requests.
      let lock: Promise<void>, full: Promise<void>;
      try { lock = this.host.lock(codes); } catch (e) { lock = Promise.reject(e); }
      try { full = this.host.fullscreen() ? Promise.resolve() : this.host.enterFullscreen(); } catch (e) { full = Promise.reject(e); }
      const results = await Promise.allSettled([lock, full]);
      if (token !== this.epoch || !this.host.playable()) { this.host.unlock(); return; }
      if (results.some(r => r.status === 'rejected') || !this.host.fullscreen()) {
        this.host.unlock(); this.state = 'denied'; return;
      }
      this.signature = codes.join(','); this.registered = true; this.state = 'active';
    } finally { this.pending = false; this.host.clear(); }
  }

  /** Called synchronously on blur/menu/chat/fullscreen changes and once each game frame.
   *  Resuming never prompts automatically: the player clicks Resume keyboard capture. */
  sync(): void {
    const allowed = this.host.fullscreen() && this.host.playable();
    const rebound = this.registered && this.signature !== captureCodes(this.host.codes()).join(',');
    if ((!allowed || rebound) && (this.registered || this.pending)) {
      // A request is permitted to enter fullscreen asynchronously. Only losing playability
      // cancels it here; fullscreen failure itself is handled by request().
      if (this.registered || !this.host.playable() || rebound) this.suspend();
    }
    if (this.registered && allowed) return;
    if (this.pending || this.state === 'denied') return;
    this.state = !this.host.supported() ? 'unavailable' : !this.host.playable() ? 'suspended'
      : !this.host.fullscreen() ? 'windowed' : this.wanted ? 'suspended' : 'available';
  }

  suspend(): void {
    ++this.epoch; this.registered = false; this.host.unlock(); this.host.clear();
    this.state = 'suspended';
  }
  revoke(): void { this.suspend(); this.state = 'denied'; }
  dispose(): void { this.wanted = false; this.suspend(); }
}
