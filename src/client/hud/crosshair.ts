// The crosshair: only while you aim (Aim held, or the right stick pointing) and for a moment after
// you shoot, then it fades away; strong while aiming. On keyboard and mouse it's where the mouse is
// (you face toward it while aiming). It marks a spot on the ground: zooming in to aim pushes that spot
// outward on screen, so the crosshair moves out with it (it stays on what you were pointing at),
// and the zoom stops where that spot would leave the screen (`zoomFloor`). Hidden while a menu has
// the mouse or the controller is in use. Also keeps where your character is on screen for the
// input (aiming turns you toward the crosshair). At eye level it's up whenever a gun's out. Sized
// to the screen and outlined; its arms open with the spread, a tick shows a hit and a red X a kill,
// and a ring runs round it while a fresh magazine goes in.
import * as THREE from 'three';
import type { Input } from '../game/input';

/** The crosshair (and the spot it marks) stays this far (px) inside the screen's edges. */
const EDGE = 24;
/** How long (ms) it stays up after your last shot. */
const AFTER_FIRE_MS = 2500;

/** The least aim zoom (camera height share) that keeps the spot under the mouse on screen: with the
 *  mouse at distance d from you and room m to the edge that way, zooming by z puts it d / z out. */
export function zoomFloor(input: Input): number {
  const p = input.crosshair(), dx = p.x - input.anchorX, dy = p.y - input.anchorY;
  const d = Math.hypot(dx, dy);
  if (d < 1) return 0;
  const ux = dx / d, uy = dy / d;
  const toX = ux > 0 ? (window.innerWidth - EDGE - input.anchorX) / ux : ux < 0 ? (EDGE - input.anchorX) / ux : Infinity;
  const toY = uy > 0 ? (window.innerHeight - EDGE - input.anchorY) / uy : uy < 0 ? (EDGE - input.anchorY) / uy : Infinity;
  const room = Math.max(1, Math.min(toX, toY));
  return d / room;
}

/** The reload ring's circumference in its SVG's units (r = 15.9: 100 round). */
const RING = 100;

export class Crosshair {
  private el = document.createElement('div');
  private label = document.createElement('span');
  private ring: SVGCircleElement;
  private v = new THREE.Vector3();
  private shown = false;
  private aiming = false;
  private blocked = false;
  private firedAt = -Infinity;
  /** At eye level with a gun out: shown (faintly) all the time, not just aiming or after a shot. */
  armed = false;
  private gapNow = -1;
  private ringNow = -1;

  constructor(parent: HTMLElement) {
    this.el.className = 'crosshair';
    this.el.innerHTML = '<i></i><i></i><i></i><i></i><b></b><em class="tick"></em><em class="kill"></em>'
      + '<svg class="reload" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9"/></svg>';
    this.ring = this.el.querySelector('.reload circle')!;
    this.el.appendChild(this.label);
    parent.appendChild(this.el);
  }

  /** A shot of yours landed: a quick white tick; `kill` it killed them: a red X. */
  hit(kill = false): void {
    const c = kill ? 'killed' : 'hit';
    this.el.classList.remove(c);
    void this.el.offsetWidth; // restart its animation
    this.el.classList.add(c);
  }

  /** How far the arms stand off the middle: `spread` the shot's spread now (rad), opened up by
   *  sustained fire and moving (shared/sim/spreadBloom.ts). */
  spread(spread: number): void {
    const gap = Math.round(Math.min(60, 4 + spread * 260));
    if (gap === this.gapNow) return;
    this.gapNow = gap;
    this.el.style.setProperty('--gap', `${gap}px`);
  }

  /** A fresh magazine going in: how far along (0..1), or -1 when not reloading. */
  reloading(k: number): void {
    const r = k < 0 ? -1 : Math.round(k * 50) / 50;
    if (r === this.ringNow) return;
    this.ringNow = r;
    this.el.classList.toggle('loading', r >= 0);
    if (r >= 0) this.ring.style.strokeDashoffset = String(RING * (1 - r));
  }

  /** Every frame, after rendering: `at` is your character (world x, height, y), or null; `scope`
   *  the camera's aim zoom right now (1 = none). */
  update(camera: THREE.Camera, at: { x: number; h: number; y: number } | null, input: Input, scope: number, hover: (x: number, y: number) => string): void {
    if (at) {
      this.v.set(at.x, at.h, at.y).project(camera);
      input.anchorX = (this.v.x * 0.5 + 0.5) * window.innerWidth;
      input.anchorY = (-this.v.y * 0.5 + 0.5) * window.innerHeight;
    }
    const show = !!at && input.enabled && this.wanted(input);
    // Riding with the mouse behind you: a shot can't be taken there.
    if (!this.state(show, input.scoped, input.fireBlocked)) return;
    const p = input.crosshair();
    // Zoomed in, the spot the mouse marks sits 1 / scope times further out from you.
    const x = input.anchorX + (p.x - input.anchorX) / scope, y = input.anchorY + (p.y - input.anchorY) / scope;
    const name = hover(x, y);
    if (this.label.textContent !== name) this.label.textContent = name;
    this.label.style.right = x > window.innerWidth / 2 ? '12px' : 'auto';
    this.label.style.left = x > window.innerWidth / 2 ? 'auto' : '12px';
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  /** First person and the chase view: the crosshair marks `p`, a spot out the way you're facing at
   *  chest height (where a shot goes), faint, and strong while Aim is held; up whenever a gun's out. */
  ahead(camera: THREE.Camera, p: { x: number; h: number; y: number } | null, input: Input): void {
    let show = !!p && input.enabled && (this.armed || this.wanted(input));
    if (p) {
      this.v.set(p.x, p.h, p.y).project(camera);
      show &&= this.v.z < 1 && Math.abs(this.v.x) < 1 && Math.abs(this.v.y) < 1;
    }
    if (!this.state(show, input.scoped, false)) return;
    if (this.label.textContent) this.label.textContent = '';
    const x = (this.v.x * 0.5 + 0.5) * window.innerWidth, y = (-this.v.y * 0.5 + 0.5) * window.innerHeight;
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  /** Up while you aim (Aim held, the right stick pointing), and for a while after a shot. */
  private wanted(input: Input): boolean {
    const now = performance.now();
    if (input.held('fire')) this.firedAt = now;
    return input.scoped || input.aimingNow || now - this.firedAt < AFTER_FIRE_MS;
  }

  /** Shown, strong (aiming), red (blocked); whether it's shown. */
  private state(show: boolean, aiming: boolean, blocked: boolean): boolean {
    if (show !== this.shown) { this.shown = show; this.el.classList.toggle('on', show); }
    if (aiming !== this.aiming) { this.aiming = aiming; this.el.classList.toggle('aiming', aiming); }
    if (blocked !== this.blocked) { this.blocked = blocked; this.el.classList.toggle('blocked', blocked); }
    return show;
  }
}
