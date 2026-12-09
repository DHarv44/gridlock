// The steering wheel under the right thumb at the wheel in the chase view (game/touch.ts). Where the
// thumb lands is the top of a wheel; turning the thumb round the wheel's center turns it, clockwise
// right, and the turn is the steering: half way to the stop is half lock. It turns past the top as
// far as you like but stops at full lock either way, like a real wheel, and springs back straight
// when you let go. The thumb pulled in onto the hub is the handbrake.

/** The wheel's radius on screen (CSS px). */
const RADIUS = 58;
/** How far the wheel turns to full lock, each way. */
const LOCK = (120 * Math.PI) / 180;
/** Inside this share of the radius the thumb is on the hub: the handbrake, and the turn holds. */
const HUB = 0.4;

const SVG = '<svg viewBox="-70 -70 140 140"><circle r="58" class="rim"/><path class="spoke" d="M-58 0H-14M14 0H58M0 14V58"/>' +
  '<circle r="14" class="hub"/><path class="mark" d="M0-58V-46"/></svg>';

export class SteeringWheel {
  /** -1 (full left) .. 1 (full right). */
  steer = 0;
  handbrake = false;
  held = false;
  private cx = 0; private cy = 0;
  private last = 0;
  private turned = 0;
  private el: HTMLElement;

  constructor(parent: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'touch-wheel';
    this.el.innerHTML = SVG;
    this.el.hidden = true;
    parent.append(this.el);
  }

  /** A thumb comes down at (x, y): that's the top of the wheel (kept on screen). */
  grab(x: number, y: number): void {
    this.cx = x;
    this.cy = Math.min(y + RADIUS, window.innerHeight - 16);
    this.last = Math.atan2(y - this.cy, x - this.cx);
    this.turned = 0;
    this.held = true;
    this.drag(x, y);
  }

  drag(x: number, y: number): void {
    if (!this.held) return;
    const dx = x - this.cx, dy = y - this.cy;
    this.handbrake = Math.hypot(dx, dy) < RADIUS * HUB;
    const a = Math.atan2(dy, dx);
    // On the hub the angle jumps about, so the wheel holds its turn there.
    if (!this.handbrake) {
      let d = a - this.last;
      if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
      this.turned = Math.max(-LOCK, Math.min(LOCK, this.turned + d));
    }
    this.last = a;
    this.steer = this.turned / LOCK;
    this.el.hidden = false;
    this.el.classList.toggle('brake', this.handbrake);
    this.el.style.transform = `translate(${this.cx}px, ${this.cy}px) rotate(${this.turned}rad)`;
  }

  /** The thumb lifts: the wheel springs back straight. */
  release(): void {
    this.held = this.handbrake = false;
    this.steer = this.turned = 0;
    this.el.hidden = true;
  }
}
