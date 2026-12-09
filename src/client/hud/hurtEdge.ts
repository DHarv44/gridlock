// Taking a hit: a red flash round the screen's edge, stronger the harder the hit, and an arc on a ring
// round the middle of the screen pointing the way it came from, for about a second (turning, the
// arc keeps pointing at where it came from). The steady red edge when badly hurt is hud/hud.ts.

import { damageFlashScale } from '../game/accessSettings';

/** The flash: its strength for a hit of no damage and per point of damage, and how fast it fades (1/s). */
const FLASH_MIN = 0.3, FLASH_PER = 1 / 40, FLASH_FADE = 2;
/** An arc shows this long (s), the most at once. */
const ARC_S = 1.1, ARCS = 4;

interface Arc { el: HTMLElement; x: number; y: number; t: number }

export class HurtEdge {
  private flash: HTMLElement;
  private k = 0;
  private arcs: Arc[] = [];

  constructor(root: HTMLElement) {
    this.flash = document.createElement('div');
    this.flash.className = 'hurt-flash';
    root.appendChild(this.flash);
    for (let i = 0; i < ARCS; i++) {
      const el = document.createElement('div');
      el.className = 'hurt-arc';
      root.appendChild(el);
      this.arcs.push({ el, x: 0, y: 0, t: 0 });
    }
  }

  /** A hit of `amount` (health and armor), from (x, y) when it's known. */
  took(amount: number, from: { x: number; y: number } | null): void {
    this.k = Math.min(0.9, Math.max(this.k, FLASH_MIN + amount * FLASH_PER));
    if (!from) return;
    // The same shooter's arc again, else the oldest.
    const near = this.arcs.find((a) => a.t > 0 && Math.hypot(a.x - from.x, a.y - from.y) < 3);
    const arc = near ?? this.arcs.reduce((a, b) => (b.t < a.t ? b : a));
    arc.x = from.x; arc.y = from.y; arc.t = ARC_S;
  }

  /** Every frame: `me` where you are; `facing` the way the view looks (rad), or null from above
   *  (north up the screen). */
  update(dt: number, me: { x: number; y: number } | null, facing: number | null): void {
    this.k = Math.max(0, this.k - dt * FLASH_FADE);
    this.flash.style.opacity = (this.k * damageFlashScale()).toFixed(3);
    for (const a of this.arcs) {
      if (a.t <= 0) continue;
      a.t = Math.max(0, a.t - dt);
      if (!me || a.t <= 0) { a.el.style.opacity = '0'; continue; }
      const way = Math.atan2(a.y - me.y, a.x - me.x);
      // On screen: from above, as on the map (y runs down the screen); at eye level, straight ahead is up.
      const turn = facing === null ? way + Math.PI / 2 : way - facing;
      a.el.style.transform = `translate(-50%, -50%) rotate(${turn.toFixed(3)}rad)`;
      a.el.style.opacity = Math.min(1, a.t / 0.35).toFixed(3);
    }
  }
}
