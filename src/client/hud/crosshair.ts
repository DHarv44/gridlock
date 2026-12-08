// The crosshair: only while you aim (Aim held, or the right stick pointing) and for a moment after
// you shoot, then it fades away; strong while aiming. On keyboard and mouse it's where the mouse is
// (you face toward it while aiming). It marks a spot on the ground: zooming in to aim pushes that spot
// outward on screen, so the crosshair moves out with it (it stays on what you were pointing at),
// and the zoom stops where that spot would leave the screen (`zoomFloor`). Hidden while a menu has
// the mouse or the controller is in use. Also keeps where your character is on screen for the
// input (aiming turns you toward the crosshair). At eye level it's up whenever a gun's out. Sized
// to the screen and outlined; its arms open with the spread, a tick shows a hit and a red X a kill,
// and a ring runs round it while a fresh magazine goes in. In the top view on keyboard and mouse it
// is the mouse pointer: up whenever the mouse moves, resting (hidden) once it's been still a moment.
// Holding the action button fills a small ring at it, until the info card shows (game/actionHold.ts).
import * as THREE from 'three';
import type { Confirmation } from '../game/combatFeedback';
import type { Input } from '../game/input';

/** The crosshair (and the spot it marks) stays this far (px) inside the screen's edges. */
const EDGE = 24;
/** How long (ms) it stays up after your last shot. */
const AFTER_FIRE_MS = 2500;
/** The top view's reticle rests (hides) once the mouse has been still this long (ms). */
const REST_MS = 1500;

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
  private confirmation = document.createElement('small');
  private actionText = document.createElement('small');
  private impactPip = document.createElement('div');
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
  /** Where on screen (px) the crosshair marks, shown or not: what holding the action looks at. */
  readonly spot = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  /** The hold's cue: a ring filling at the spot while the action is held. */
  private cue = document.createElement('div');
  private cueRing: SVGCircleElement;
  private cueNow = -1;

  constructor(parent: HTMLElement) {
    this.el.className = 'crosshair';
    this.el.innerHTML = '<i></i><i></i><i></i><i></i><b></b><em class="tick"></em><em class="kill"></em>'
      + '<svg class="reload" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9"/></svg>';
    this.ring = this.el.querySelector('.reload circle')!;
    this.el.appendChild(this.label);
    this.confirmation.className = 'combat-confirm'; this.el.appendChild(this.confirmation);
    this.actionText.className = 'weapon-action'; this.el.appendChild(this.actionText);
    parent.appendChild(this.el);
    this.impactPip.className = 'combat-impact-pip'; parent.appendChild(this.impactPip);
    this.cue.className = 'hold-cue';
    this.cue.innerHTML = '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15.9"/></svg>';
    this.cueRing = this.cue.querySelector('circle')!;
    parent.appendChild(this.cue);
  }

  /** Physical landing point, separate from the top-down aiming cursor. Spread can still miss. */
  impact(camera: THREE.Camera, p: { x: number; y: number; h: number } | null, label: string): void {
    if (p) this.v.set(p.x, p.h, p.y).project(camera);
    const show = !!p && this.v.z > -1 && this.v.z < 1 && Math.abs(this.v.x) < 1 && Math.abs(this.v.y) < 1;
    this.impactPip.style.display = show ? 'block' : 'none';
    if (!show) return;
    this.impactPip.textContent = label;
    this.impactPip.style.transform = `translate(${(this.v.x * .5 + .5) * window.innerWidth}px,${(-this.v.y * .5 + .5) * window.innerHeight}px)`;
  }

  /** The hold's ring at the spot, filled as far as the hold has gone (hidden when there's none). */
  private holding(input: Input): void {
    const k = input.enabled ? Math.round(input.holdCue() * 50) / 50 : -1;
    if (k >= 0) this.cue.style.transform = `translate(${this.spot.x.toFixed(1)}px, ${this.spot.y.toFixed(1)}px)`;
    if (k === this.cueNow) return;
    this.cueNow = k;
    this.cue.classList.toggle('on', k >= 0);
    if (k >= 0) this.cueRing.style.strokeDashoffset = String(RING * (1 - k));
  }

  /** A shot of yours landed: a quick white tick; `kill` it killed them: a red X. */
  hit(kill = false, head = false): void {
    this.el.classList.toggle('headshot', head && !kill);
    const c = kill ? 'killed' : 'hit';
    // Both selectors drive the shared confirmation label; leaving either on prevents a restart.
    this.el.classList.remove('hit', 'killed');
    void this.el.offsetWidth; // restart its animation
    this.el.classList.add(c);
  }

  confirm(kind: Confirmation): void {
    this.confirmation.textContent = { hit: '', head: 'HEADSHOT', armor: 'ARMOR', break: 'ARMOR BREAK', down: 'DOWNED', kill: 'ELIMINATED' }[kind];
    this.el.dataset.confirm = kind;
    this.hit(kind === 'kill', kind === 'head');
  }
  action(text: string): void { if (this.actionText.textContent !== text) this.actionText.textContent = text; }

  /** How far the arms stand off the middle: `spread` the shot's cone now (rad), opened up by
   *  sustained fire and moving (shared/sim/recoil.ts). */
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
   *  the camera's aim zoom right now (1 = none); `top` the top view, where the mouse moves it freely. */
  update(camera: THREE.Camera, at: { x: number; h: number; y: number } | null, input: Input, scope: number, hover: (x: number, y: number) => string, top = false): void {
    if (at) {
      this.v.set(at.x, at.h, at.y).project(camera);
      input.anchorX = (this.v.x * 0.5 + 0.5) * window.innerWidth;
      input.anchorY = (-this.v.y * 0.5 + 0.5) * window.innerHeight;
    }
    const p = input.crosshair();
    // Zoomed in, the spot the mouse marks sits 1 / scope times further out from you.
    const zoom = top && input.mouseActive && !input.aimHelp ? 1 : scope;
    const x = input.anchorX + (p.x - input.anchorX) / zoom, y = input.anchorY + (p.y - input.anchorY) / zoom;
    this.spot.x = x; this.spot.y = y;
    this.holding(input);
    const moved = top && input.mouseActive && performance.now() - input.mouseMovedAt < REST_MS;
    const show = !!at && input.enabled && (moved || this.wanted(input));
    // Riding with the mouse behind you: a shot can't be taken there.
    if (!this.state(show, input.scoped, input.fireBlocked)) return;
    const name = hover(x, y);
    if (this.label.textContent !== name) this.label.textContent = name;
    this.label.style.right = x > window.innerWidth / 2 ? '12px' : 'auto';
    this.label.style.left = x > window.innerWidth / 2 ? 'auto' : '12px';
    this.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  }

  /** First person and the chase view: the crosshair marks `p`, a spot out the way you're facing at
   *  chest height (where a shot goes), faint, and strong while Aim is held; up whenever a gun's out.
   *  `blocked`: in a vehicle, looking where a shot can't be taken from your seat (dimmed, not moved). */
  ahead(camera: THREE.Camera, p: { x: number; h: number; y: number } | null, input: Input, blocked = false): void {
    let show = !!p && input.enabled && (this.armed || this.wanted(input));
    if (p) {
      this.v.set(p.x, p.h, p.y).project(camera);
      show &&= this.v.z < 1 && Math.abs(this.v.x) < 1 && Math.abs(this.v.y) < 1;
    }
    const on = !!p && this.v.z < 1 && Math.abs(this.v.x) < 1 && Math.abs(this.v.y) < 1;
    const center = !input.aimHelp && !input.inVehicle;
    if (center) show = !!p && input.enabled && (this.armed || this.wanted(input));
    const x = on && !center ? (this.v.x * 0.5 + 0.5) * window.innerWidth : window.innerWidth / 2;
    const y = on && !center ? (-this.v.y * 0.5 + 0.5) * window.innerHeight : window.innerHeight / 2;
    this.spot.x = x; this.spot.y = y;
    this.holding(input);
    if (!this.state(show, input.scoped, blocked)) return;
    if (this.label.textContent) this.label.textContent = '';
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
