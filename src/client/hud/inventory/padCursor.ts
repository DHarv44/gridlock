// The inventory on a controller: a cursor that steps between slots and grid cells with the D-pad or
// stick. A picks a thing up and puts it down where the cursor is (its top-left corner), Y turns it
// while held (else sends it across to the stash), X uses or equips it, RB opens its menu, B lets go
// (or closes the screen).
import type { EquipSlot } from '../../../shared/gearGrid';
import type { GearItem, GearView } from '../../../shared/gearView';
import type { NavCmd } from '../../game/input';
import { showSpot } from './drag';
import { type Held, type Spot, spotFor, type Target } from './place';
import { gridsOf, rectsIn } from './view';

type At = { slot: EquipSlot } | { box: string; g: number; x: number; y: number };

export interface PadHost {
  root: HTMLElement;
  view: () => GearView | null;
  cell: () => number;
  drop: (held: Held, spot: Spot) => void;
  use: (t: GearItem) => void;
  quick: (t: GearItem) => void;
  menu: (t: GearItem, x: number, y: number) => void;
  close: () => void;
}

const same = (a: At, b: At) => ('slot' in a ? 'slot' in b && a.slot === b.slot : !('slot' in b) && a.box === b.box && a.g === b.g && a.x === b.x && a.y === b.y);

export class PadCursor {
  private at: At | null = null;
  held: Held | null = null;
  private el = document.createElement('div');

  constructor(private host: PadHost) {
    this.el.className = 'inv-cursor';
    this.el.hidden = true;
    host.root.appendChild(this.el);
  }

  /** Every place the cursor can stop, with its rect on screen. */
  private stops(): { at: At; r: DOMRect }[] {
    const out: { at: At; r: DOMRect }[] = [];
    for (const el of this.host.root.querySelectorAll<HTMLElement>('[data-slot]')) out.push({ at: { slot: el.dataset.slot as EquipSlot }, r: el.getBoundingClientRect() });
    const c = this.host.cell();
    for (const el of this.host.root.querySelectorAll<HTMLElement>('.inv-grid')) {
      const r = el.getBoundingClientRect(), w = Math.round(r.width / c), h = Math.round(r.height / c);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out.push({ at: { box: el.dataset.box!, g: Number(el.dataset.g), x, y }, r: new DOMRect(r.left + x * c, r.top + y * c, c, c) });
    }
    return out;
  }

  private rectOf(at: At): DOMRect | null { return this.stops().find((s) => same(s.at, at))?.r ?? null; }

  /** The thing under the cursor. */
  private thing(): GearItem | null {
    const v = this.host.view(), at = this.at;
    if (!v || !at) return null;
    if ('slot' in at) return v.slots[at.slot] ?? null;
    const g = gridsOf(v, at.box)[at.g];
    const q = g && rectsIn(g).find((q) => at.x >= q.x && at.x < q.x + q.w && at.y >= q.y && at.y < q.y + q.h);
    return q ? g.at.find((p) => p[3].u === q.u)![3] : null;
  }

  private target(): Target | null {
    const at = this.at;
    return !at ? null : 'slot' in at ? at : { ...at, px: at.x, py: at.y };
  }

  /** Redraws the cursor (and, holding something, where it would go). */
  draw(): void {
    if (!this.at || !this.rectOf(this.at)) this.at = this.stops()[0]?.at ?? null;
    const r = this.at && this.rectOf(this.at);
    this.el.hidden = !r;
    if (r) Object.assign(this.el.style, { left: `${r.left - 2}px`, top: `${r.top - 2}px`, width: `${r.width}px`, height: `${r.height}px` });
    const v = this.host.view(), t = this.target();
    if (!this.held || !v || !t) { showSpot(null, null); return; }
    const el = 'slot' in t ? this.host.root.querySelector<HTMLElement>(`[data-slot="${t.slot}"]`) : this.host.root.querySelector<HTMLElement>(`.inv-grid[data-box="${t.box}"][data-g="${t.g}"]`);
    showSpot(el, spotFor(v, this.held, t));
  }

  hide(): void { this.el.hidden = true; this.held = null; showSpot(null, null); }

  private step(dir: NavCmd): void {
    const here = this.at && this.rectOf(this.at);
    if (!here) { this.draw(); return; }
    const cx = here.left + here.width / 2, cy = here.top + here.height / 2;
    const [dx, dy] = dir === 'left' ? [-1, 0] : dir === 'right' ? [1, 0] : dir === 'up' ? [0, -1] : [0, 1];
    let best: At | null = null, score = Infinity;
    for (const s of this.stops()) {
      const px = s.r.left + s.r.width / 2 - cx, py = s.r.top + s.r.height / 2 - cy;
      const along = px * dx + py * dy, across = Math.abs(px * dy - py * dx);
      if (along < 4) continue;
      const sc = along + across * 2.5;
      if (sc < score) { score = sc; best = s.at; }
    }
    if (best) this.at = best;
  }

  nav(c: NavCmd): void {
    const v = this.host.view();
    if (c === 'up' || c === 'down' || c === 'left' || c === 'right') this.step(c);
    else if (c === 'back') { if (this.held) this.held = null; else { this.host.close(); return; } }
    else if (c === 'turn') { if (this.held) this.held.r = !this.held.r; else { const t = this.thing(); if (t) this.host.quick(t); } }
    else if (c === 'use') { const t = this.thing(); if (t && !this.held) this.host.use(t); }
    else if (c === 'zoomIn') { const t = this.thing(), r = this.at && this.rectOf(this.at); if (t && r && !this.held) this.host.menu(t, r.right, r.top); }
    else if (c === 'ok' && v) {
      const t = this.target();
      if (this.held && t) {
        const spot = spotFor(v, this.held, t);
        if (spot.ok) { const h = this.held; this.held = null; this.host.drop(h, spot); }
      } else if (!this.held) {
        const thing = this.thing();
        if (thing) this.held = { u: thing.u, t: thing, r: false };
      }
    }
    this.draw();
  }
}
