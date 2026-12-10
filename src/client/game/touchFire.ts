// The fire button for touch play in first person and the chase view (game/touch.ts), the way phone
// shooters do it: press to fire (a tap is one shot), hold for more, and drag the same thumb to keep
// looking round while you shoot. Top-down there's no button: the right thumb aims and fires.

export interface FireHooks {
  /** A one-tick press of fire (a tap still shoots once). */
  tap(): void;
  /** Look round by this drag (CSS px across, down). */
  look(dx: number, dy: number): void;
}

const CROSSHAIR = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="6.5" fill="none" stroke-width="2"/><path d="M12 1.5v6M12 16.5v6M1.5 12h6M16.5 12h6" stroke-width="2"/></svg>';

export class FireButton {
  /** A thumb is on it: fire is held. */
  held = false;
  private id = -1;
  private x = 0;
  private y = 0;
  readonly el: HTMLElement;

  constructor(parent: HTMLElement, private hooks: FireHooks) {
    const b = this.el = document.createElement('div');
    b.className = 'touch-fire';
    b.innerHTML = CROSSHAIR;
    b.hidden = true;
    parent.append(b);
    const opts = { passive: false } as const;
    // Cancelled so the browser sends no made-up mouse events (they'd read as a mouse in use).
    b.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (this.held) return;
      const t = e.changedTouches[0];
      this.id = t.identifier; this.x = t.clientX; this.y = t.clientY;
      this.held = true;
      b.classList.add('down');
      this.hooks.tap();
    }, opts);
    b.addEventListener('touchmove', (e) => {
      e.preventDefault(); e.stopPropagation();
      for (const t of Array.from(e.changedTouches)) {
        if (t.identifier !== this.id) continue;
        this.hooks.look(t.clientX - this.x, t.clientY - this.y);
        this.x = t.clientX; this.y = t.clientY;
      }
    }, opts);
    const up = (e: TouchEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (Array.from(e.changedTouches).some((t) => t.identifier === this.id)) this.release();
    };
    b.addEventListener('touchend', up, opts);
    b.addEventListener('touchcancel', up, opts);
  }

  release(): void {
    this.held = false;
    this.id = -1;
    this.el.classList.remove('down');
  }

  show(on: boolean): void {
    if (this.el.hidden === !on) return;
    this.el.hidden = !on;
    if (!on) this.release();
  }
}
