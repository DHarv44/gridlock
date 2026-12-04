// The gunsmith screen (docs/PLAN.md section O), opened at a workbench: a gun shop's, or at a place of
// yours. The gun large and side-on in the middle of a dark bench, a marker on each of its slots
// showing what's fitted; pick a slot and the side lists what's on it and what you have that fits,
// the bars showing the gun with your choice against how it is now. Fitting or taking a part off takes
// a moment. Slots left / right (A D, arrows, the D-pad or a tap on a marker), choices up / down, fit
// with Enter / E / A, guns with Z / X or the bumpers, out with Esc / Backspace / B. Every change goes
// to the server (items/gunsmith.ts), whose next inventory view is the truth.
import type { C2S, GearView } from '../../shared/protocol';
import { ITEMS, PART_SLOTS, type PartSlot, WEAPONS } from '../../shared/packs';
import { uiSound } from '../front/uiSound';
import type { NavCmd } from '../game/input';
import { GunsmithStage } from '../render/gunsmithStage';
import { esc } from './tableFelt';
import { partsWith, type SmithGun, type SmithOption, slotOptions, slotsOf, smithGuns, smithStats } from './gunsmithRows';
import { modChanges, SLOT_NAME } from './partText';

export interface SmithHost {
  /** The bench's place. */
  where: string;
  gear: () => GearView | null;
  send: (m: Extract<C2S, { t: 'item' }>) => void;
  close: () => void;
  /** The gun to start on (its thing `u`). */
  gun?: number;
}

/** How long fitting or taking off a part takes (s). */
const WORK = 0.9;
const FADE_MS = 220;

export class Gunsmith {
  private root = document.createElement('div');
  private fade = document.createElement('div');
  private host: SmithHost | null = null;
  private stage: GunsmithStage | null = null;
  private guns: SmithGun[] = [];
  private gu = 0;                  // the gun's thing u
  private slot: PartSlot = 'optic';
  private opt = 0;
  private opts: SmithOption[] = [];
  private work = 0;                // seconds left fitting (0: idle)
  private pending: Extract<C2S, { t: 'item' }> | null = null; // sent when the work's done
  private busy = false;
  private raf = 0;
  private last = 0;
  private seen: GearView | null = null;
  private keys = (e: KeyboardEvent) => this.onKey(e);

  constructor() {
    this.fade.className = 'screen-fade';
    this.root.className = 'smith';
    this.root.hidden = true;
    document.body.append(this.fade, this.root);
  }

  get isOpen(): boolean { return !!this.host; }

  open(host: SmithHost): void {
    if (this.host) return;
    this.host = host;
    this.guns = smithGuns(host.gear());
    this.gu = this.guns.find((g) => g.u === host.gun)?.u ?? this.guns[0]?.u ?? 0;
    void this.blackout(() => {
      this.build();
      this.root.hidden = false;
      this.stage = new GunsmithStage(this.root.querySelector('canvas')!);
      this.pickGun(0);
      window.addEventListener('keydown', this.keys, true);
      this.last = performance.now();
      const loop = () => {
        const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000);
        this.last = now;
        this.tick(dt);
        this.raf = requestAnimationFrame(loop);
      };
      loop();
    });
  }

  leave(): void {
    const h = this.host;
    if (!h || this.busy) return;
    this.busy = true;
    uiSound('back');
    void this.blackout(() => {
      cancelAnimationFrame(this.raf);
      window.removeEventListener('keydown', this.keys, true);
      this.stage?.dispose();
      this.stage = null;
      this.root.hidden = true;
      this.root.innerHTML = '';
      this.host = null;
      this.busy = false;
      this.work = 0;
      this.pending = null;
      this.seen = null;
      h.close();
    });
  }

  private async blackout(during: () => void): Promise<void> {
    this.fade.classList.add('on');
    await new Promise((r) => setTimeout(r, FADE_MS));
    during();
    await new Promise((r) => setTimeout(r, 60));
    this.fade.classList.remove('on');
  }

  private get gun(): SmithGun | undefined { return this.guns.find((g) => g.u === this.gu); }

  nav(c: NavCmd): void {
    if (c === 'back') this.leave();
    else if (c === 'ok') this.go();
    else if (c === 'left' || c === 'right') this.stepSlot(c === 'left' ? -1 : 1);
    else if (c === 'up' || c === 'down') this.pickOpt(this.opt + (c === 'up' ? -1 : 1));
    else if (c === 'zoomOut' || c === 'zoomIn') this.pickGun(c === 'zoomOut' ? -1 : 1);
  }

  private onKey(e: KeyboardEvent): void {
    const map: Record<string, NavCmd> = {
      ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      Enter: 'ok', KeyE: 'ok', Space: 'ok', Backspace: 'back', Escape: 'back', KeyZ: 'zoomOut', KeyX: 'zoomIn',
    };
    const c = map[e.code];
    if (!c) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) this.nav(c);
  }

  /** The next gun (`by` ±1; 0 the one picked), its first slot picked. */
  private pickGun(by: number): void {
    const n = this.guns.length;
    if (!n || this.work) return;
    const k = (Math.max(0, this.guns.findIndex((g) => g.u === this.gu)) + by + n) % n;
    if (by) uiSound('move');
    this.gu = this.guns[k].u;
    this.slot = slotsOf(this.guns[k].w)[0];
    this.opt = 0;
    this.draw();
  }

  private stepSlot(by: number): void {
    const g = this.gun;
    if (!g || this.work) return;
    const s = slotsOf(g.w), k = (s.indexOf(this.slot) + by + s.length) % s.length;
    this.pickSlot(s[k]);
  }

  private pickSlot(s: PartSlot): void {
    if (this.work || s === this.slot) return;
    uiSound('move');
    this.slot = s;
    this.opt = 0;
    this.draw();
  }

  private pickOpt(k: number): void {
    if (this.work || k < 0 || k >= this.opts.length || k === this.opt) return;
    uiSound('move');
    this.opt = k;
    this.draw();
  }

  /** Fits the chosen part, or takes the fitted one off: a moment's work, then it goes to the server. */
  private go(): void {
    const g = this.gun, o = this.opts[this.opt];
    if (!g || !o || o.no || this.work) { uiSound('back'); return; }
    uiSound('choose');
    this.work = WORK;
    const msg: Extract<C2S, { t: 'item' }> = o.on ? { t: 'item', op: 'unfit', u: g.u, n: PART_SLOTS.indexOf(this.slot) } : { t: 'item', op: 'fit', u: o.u, to: g.u };
    this.pending = msg;
    this.draw();
  }

  private tick(dt: number): void {
    if (this.work) {
      this.work = Math.max(0, this.work - dt);
      if (!this.work && this.pending) { this.host?.send(this.pending); this.pending = null; uiSound('choose'); }
      const bar = this.root.querySelector<HTMLElement>('.smith-go i');
      if (bar) bar.style.width = `${(this.work ? 1 - this.work / WORK : 0) * 100}%`;
    }
    // A new view from the server (the work done, or anything else changed): drawn again from it.
    const v = this.host?.gear() ?? null;
    if (v !== this.seen) { this.seen = v; this.guns = smithGuns(v); if (!this.gun && this.guns.length) this.pickGun(0); else this.draw(); }
    this.stage?.render(dt);
    this.place();
  }

  /** Each slot's marker where it falls on the gun. */
  private place(): void {
    const at = this.stage?.marks() ?? {};
    this.root.querySelectorAll<HTMLElement>('.smith-mark').forEach((m) => {
      const p = at[m.dataset.slot as PartSlot];
      m.hidden = !p;
      if (p) m.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
    });
  }

  private build(): void {
    this.root.innerHTML = `<canvas class="smith-view"></canvas><div class="smith-marks"></div>
      <header class="smith-head"><h2>Workbench</h2><p class="smith-where"></p><div class="smith-guns"></div></header>
      <aside class="smith-side"><h3 class="smith-slot"></h3><div class="smith-opts"></div><div class="smith-stats"></div>
      <div class="smith-acts"><button class="primary smith-go"><i></i><span></span></button><button class="out">Done</button></div></aside>`;
    this.root.querySelector('.smith-where')!.textContent = this.host!.where;
    this.root.querySelector('.smith-go')!.addEventListener('click', () => this.go());
    this.root.querySelector('.out')!.addEventListener('click', () => this.leave());
  }

  /** Everything but the gun: its tabs, the markers, the slot's choices, the bars and the button. */
  private draw(): void {
    const g = this.gun, v = this.host?.gear() ?? null;
    if (!this.root.firstChild) return;
    const tabs = this.root.querySelector('.smith-guns')!, marks = this.root.querySelector('.smith-marks')!;
    tabs.replaceChildren(...this.guns.map((x) => this.button(`smith-gun${x.u === this.gu ? ' on' : ''}`, esc(WEAPONS[x.w].name), () => { if (x.u !== this.gu && !this.work) { this.gu = x.u; this.pickGun(0); } })));
    if (!g) {
      marks.replaceChildren();
      this.root.querySelector('.smith-slot')!.textContent = 'No gun here takes parts';
      this.root.querySelector('.smith-opts')!.replaceChildren();
      this.root.querySelector('.smith-stats')!.innerHTML = '';
      this.root.querySelector<HTMLButtonElement>('.smith-go')!.hidden = true;
      return;
    }
    this.stage?.show(g.w, g.parts);
    const slots = slotsOf(g.w);
    if (!slots.includes(this.slot)) this.slot = slots[0];
    marks.replaceChildren(...slots.map((s) => {
      const on = g.parts.find((i) => ITEMS[i]?.part?.slot === s);
      const b = this.button(`smith-mark${s === this.slot ? ' on' : ''}${on !== undefined ? ' fitted' : ''}`, `<b>${SLOT_NAME[s]}</b>${on !== undefined ? `<span>${esc(ITEMS[on].name)}</span>` : ''}`, () => this.pickSlot(s));
      b.dataset.slot = s;
      return b;
    }));
    this.opts = slotOptions(v, g, this.slot);
    this.opt = Math.min(this.opt, Math.max(0, this.opts.length - 1));
    this.root.querySelector('.smith-slot')!.textContent = SLOT_NAME[this.slot];
    const list: HTMLElement[] = this.opts.map((o, k) => {
      const it = ITEMS[o.i], ch = modChanges(it.part?.mods ?? {}).map((c) => `<em class="${c.good ? 'good' : 'bad'}">${c.name} ${c.text}</em>`).join('');
      const tag = o.on ? 'Fitted' : o.no ?? (o.n > 1 ? `×${o.n}` : '');
      const b = this.button(`smith-opt${k === this.opt ? ' on' : ''}${o.no ? ' no' : ''}${o.on ? ' fitted' : ''}`, `<b>${esc(it.name)}</b><small>${esc(tag)}</small><div>${ch || '<em>Looks only</em>'}</div>`, () => { if (k === this.opt) this.go(); else this.pickOpt(k); });
      return b;
    });
    const fits = WEAPONS[g.w].parts?.[this.slot]?.fits.map((id) => ITEMS.find((x) => x.id === id)?.name ?? id) ?? [];
    if (!this.opts.some((o) => !o.on)) list.push(this.note(`Nothing of yours fits here. Fits: ${fits.join(', ')}.`));
    this.root.querySelector('.smith-opts')!.replaceChildren(...list);
    this.root.querySelector('.smith-opts .on')?.scrollIntoView({ block: 'nearest' });
    const o = this.opts[this.opt];
    this.root.querySelector('.smith-stats')!.innerHTML = smithStats(g.w, g.parts, partsWith(g, this.slot, o));
    const go = this.root.querySelector<HTMLButtonElement>('.smith-go')!;
    go.hidden = !o;
    go.disabled = !o || !!o.no;
    go.classList.toggle('working', !!this.work);
    go.querySelector('span')!.textContent = this.work ? (o?.on ? 'Taking off…' : 'Fitting…') : o?.on ? 'Take off' : 'Fit';
  }

  private button(cls: string, html: string, click: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.innerHTML = html;
    b.addEventListener('click', click);
    return b;
  }

  private note(text: string): HTMLElement {
    const p = document.createElement('p');
    p.className = 'smith-none';
    p.textContent = text;
    return p;
  }
}
