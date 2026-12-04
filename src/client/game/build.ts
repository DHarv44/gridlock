// Build mode (docs/GROW.md, Placement): "Place" on a thing in your bag (hud/inventory/menu.ts) puts
// its ghost in front of you in a room of yours, snapped to the placing grid (shared/placing.ts), green
// where it fits. You walk it about; the mouse points it in the top view. E or a click puts it down
// (and the next one, while you've more); R turns it; Esc or a right-click is done. On the pad the
// action button puts it down, X turns it, B is done. Picking one back up is E beside it (game.ts).
import { ITEMS } from '../../shared/packs';
import type { City } from '../../shared/world/cityTypes';
import { fits, type Fit, type Placed, REACH } from '../../shared/placing';
import type { C2S } from '../../shared/protocol';
import { PAD, type Pad } from './gamepad';
import type { PlacedView } from '../render/placedView';

/** How far in front of you the ghost stands without the mouse (m), and how near a thing of yours
 *  has to be to pick it up. */
const AHEAD = 1.1, PICK = 1.5;

export interface BuildHost {
  send: (m: C2S) => void;
  /** A thing of item `i` in your bag (its id), or -1: none left. */
  uOf: (i: number) => number;
  pad: Pad;
}

export class Builder {
  private item = -1;
  private r = 0;
  private fit: Fit | null = null;
  private k = -1;
  private keys = (e: KeyboardEvent) => this.key(e);
  private mouse = (e: MouseEvent) => this.click(e);
  private menu = (e: MouseEvent) => { if (this.active) e.preventDefault(); };

  constructor(private city: City, private view: PlacedView, private host: BuildHost) {}

  get active(): boolean { return this.item >= 0; }

  /** Starts placing item `i` (from the bag's "Place"). */
  start(i: number): void {
    if (!this.active) {
      window.addEventListener('keydown', this.keys, true);
      window.addEventListener('mousedown', this.mouse, true);
      window.addEventListener('contextmenu', this.menu, true);
      this.host.pad.kept.add(PAD.x).add(PAD.b);
    }
    this.item = i;
  }

  stop(): void {
    if (!this.active) return;
    this.item = -1;
    this.fit = null;
    this.view.setGhost(null);
    window.removeEventListener('keydown', this.keys, true);
    window.removeEventListener('mousedown', this.mouse, true);
    window.removeEventListener('contextmenu', this.menu, true);
    this.host.pad.kept.delete(PAD.x);
    this.host.pad.kept.delete(PAD.b);
  }

  /** Each frame, after the pad's poll: X turns it, B is done. */
  padTick(): void {
    if (!this.active) return;
    const pad = this.host.pad;
    if (pad.rawPressed(PAD.x)) this.turn();
    if (pad.rawPressed(PAD.b)) this.stop();
  }

  /** Each frame: where the ghost goes. `aim` the mouse's ground point (top view), else in front of
   *  you; `k` the room you're in (-1: none), `rooms` the ones that are yours. What the prompt says. */
  update(me: { x: number; y: number; angle: number }, aim: { x: number; y: number } | null, k: number, rooms: readonly number[]): string | null {
    if (!this.active) return null;
    if (this.host.uOf(this.item) < 0) { this.stop(); return null; }
    let x = me.x + Math.cos(me.angle) * AHEAD, y = me.y + Math.sin(me.angle) * AHEAD;
    if (aim) {
      const d = Math.hypot(aim.x - me.x, aim.y - me.y), s = d > REACH ? REACH / d : 1;
      x = me.x + (aim.x - me.x) * s; y = me.y + (aim.y - me.y) * s;
    }
    this.k = k;
    this.fit = k >= 0 && rooms.includes(k) ? fits(this.city, k, this.item, this.r, x, y, this.view.all) : { ok: false, x, y, why: 'Only in a room of yours.' };
    this.view.setGhost({ i: this.item, x: this.fit.x, y: this.fit.y, r: this.r, ok: this.fit.ok });
    const name = nameOf(this.item);
    return this.fit.ok ? `Put down the ${name}` : `${name}: ${this.fit.why}`;
  }

  /** Puts it down where the ghost is, if it fits. */
  place(): void {
    const u = this.host.uOf(this.item);
    if (!this.fit?.ok || u < 0) return;
    this.host.send({ t: 'place', op: 'put', u, k: this.k, x: this.fit.x, y: this.fit.y, r: this.r });
  }

  turn(): void { this.r = (this.r + 1) % 4; }

  /** A thing of yours within reach to pick up (E), when not placing. */
  pickUp: Placed | null = null;

  /** Each HUD update: build mode's ghost and what it says, or a thing of yours to pick up. `open` the
   *  open room (render/interiors.ts openIndex); `footFree`: on foot with nothing else to do here. */
  prompt(me: { x: number; y: number; angle: number }, aim: { x: number; y: number } | null, open: number, rooms: readonly number[], footFree: boolean): string | null {
    const i = this.city.interiors[open], R = i?.room;
    const k = R && me.x > R.x0 && me.x < R.x1 && me.y > R.y0 && me.y < R.y1 ? open : -1;
    if (this.active) { this.pickUp = null; return this.update(me, aim, k, rooms); }
    this.pickUp = footFree ? this.nearestMine(me.x, me.y) : null;
    return this.pickUp ? `Pick up the ${nameOf(this.pickUp.i)}` : null;
  }

  /** The thing of yours nearest you, within reach to pick up: what stands on something first. */
  nearestMine(x: number, y: number): Placed | null {
    let best: Placed | null = null, bd = PICK;
    for (const p of this.view.all) {
      if (!p.mine) continue;
      const d = Math.hypot(p.x - x, p.y - y) - (p.on !== undefined ? 0.01 : 0);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  private key(e: KeyboardEvent): void {
    if (e.code === 'KeyR') { if (!e.repeat) this.turn(); }
    else if (e.code === 'Escape') this.stop();
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  private click(e: MouseEvent): void {
    if (!(e.target instanceof HTMLCanvasElement)) return;
    if (e.button === 0) this.place();
    else if (e.button === 2) this.stop();
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}

const nameOf = (i: number) => (ITEMS[i]?.name ?? 'thing').toLowerCase();
