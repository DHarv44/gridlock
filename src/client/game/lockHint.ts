// "Click to look around": shown while the game should have the mouse (first person or the chase
// view, nothing open) but the browser hasn't given it back yet. After Esc the browser refuses to
// lock the mouse again without a click (and for a moment after, even with one), so Resume can't
// always take it: then this says a click will (game/input.ts takes it on the next click).
export class LockHint {
  private el: HTMLDivElement | null = null;

  /** `over`: the game's canvas; the hint goes in beside it (and so leaves with the game). */
  show(on: boolean, over: HTMLElement): void {
    if (!on && !this.el) return;
    if (!this.el) {
      const el = document.createElement('div');
      el.textContent = 'Click to look around';
      el.style.cssText = 'position:fixed;left:50%;top:58%;transform:translateX(-50%);padding:6px 14px;'
        + 'border-radius:6px;background:rgba(10,14,20,0.72);color:#e8edf2;font:600 14px system-ui,sans-serif;'
        + 'pointer-events:none;z-index:5;letter-spacing:0.02em';
      (over.parentElement ?? document.body).appendChild(el);
      this.el = el;
    }
    this.el.hidden = !on;
  }
}
