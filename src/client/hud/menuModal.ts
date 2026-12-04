// The in-game menus (the pause menu, controls, every shop, property, ATM and elevator menu) in the
// box the bar games and shop counters use (hud/tableRoom.ts): the title, what it's about and the
// way out along the top, tabs under it, then a list of rows. A row does something on a click, or
// holds several slots that each do (controls). A controller drives it with nav(): up/down between
// rows, left/right between slots or tabs, LB / RB the tab before or after, A to press, B to go
// back. The arrow keys, Enter and Backspace do the same.
import { uiSound } from '../front/uiSound';
import type { NavCmd } from '../game/input';
import './menuModal.css';

export interface MenuSlot {
  text: string;
  /** Waiting for input / currently selected. */
  active?: boolean;
  empty?: boolean;
  /** None: shown, not changeable (focus passes over it). */
  onClick?: () => void;
}

export interface MenuRow {
  name: string;
  sub?: string;
  price?: string;
  affordable?: boolean;
  disabled?: boolean;
  group?: string;
  onClick?: () => void;
  slots?: MenuSlot[];
}

export interface MenuTab { label: string; active: boolean; onClick: () => void }

export interface MenuContent {
  title: string;
  subtitle?: string;
  /** The button at the top right (default 'Close'). */
  closeText?: string;
  tabs?: MenuTab[];
  rows: MenuRow[];
  leadingRows?: MenuRow[];
  html?: string;
  /** Controller B / back and the top-right button; defaults to closing. */
  back?: () => void;
}

export interface MenuHooks {
  /** A key is being rebound: the menu leaves the keyboard alone. */
  capturing: () => boolean;
  opened: () => void;
  closed: () => void;
}

const KEYS: Record<string, NavCmd> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', Backspace: 'back' };

export class MenuModal {
  readonly el = document.createElement('div');
  private box = document.createElement('div');
  private renderFn: (() => MenuContent) | null = null;
  private content: MenuContent | null = null;
  private sig = '';
  private view = '';
  /** Focusable elements by row, rebuilt on render (the tabs are row 0 when there are any). */
  private grid: HTMLElement[][] = [];
  private fr = 0;
  private fc = 0;
  private padFocus = false;
  private fresh = false;
  private keys = (e: KeyboardEvent) => this.onKey(e);
  onClose: () => void = () => {};

  constructor(private hooks: MenuHooks) {
    this.el.className = 'garage tableroom menu-modal';
    this.el.hidden = true;
    this.box.className = 'garage-box tr-box mm-box';
    this.el.appendChild(this.box);
    // A click on the dimmed screen round the box closes it, as the way-out button does.
    this.el.addEventListener('click', (e) => { if (e.target === this.el) this.nav('back'); });
    this.el.addEventListener('mousemove', () => { if (this.padFocus) { this.padFocus = false; this.showFocus(); } });
    document.body.appendChild(this.el);
  }

  get isOpen(): boolean { return !this.el.hidden; }

  open(render: () => MenuContent): void {
    const was = this.isOpen;
    this.renderFn = render;
    this.sig = '';
    this.fr = this.fc = 0;
    this.fresh = true;
    this.refresh();
    this.fresh = false;
    if (was) return;
    this.el.hidden = false;
    window.addEventListener('keydown', this.keys, true);
    this.hooks.opened();
  }

  close(): void {
    if (!this.isOpen) return;
    this.el.hidden = true;
    window.removeEventListener('keydown', this.keys, true);
    this.renderFn = null;
    this.content = null;
    this.padFocus = false;
    this.el.oninput = null;
    this.onClose();
    this.onClose = () => {};
    this.hooks.closed();
  }

  /** Controller (and arrow key) navigation. */
  nav(c: NavCmd): void {
    if (c === 'back') { uiSound('back'); const b = this.content?.back; if (b) b(); else this.close(); return; }
    // LB / RB: the tab before or after.
    if (c === 'zoomIn' || c === 'zoomOut') {
      const tabs = this.content?.tabs;
      if (!tabs?.length) return;
      const i = (tabs.findIndex((t) => t.active) + (c === 'zoomIn' ? 1 : -1) + tabs.length) % tabs.length;
      uiSound('move');
      tabs[i].onClick();
      this.fr = 0;
      this.fc = i;
      this.showFocus();
      return;
    }
    if (!this.grid.length) return;
    if (!this.padFocus) { this.padFocus = true; this.showFocus(); return; }
    if (c === 'ok') { this.grid[this.fr]?.[this.fc]?.click(); return; }
    if (c === 'use' || c === 'turn') return;
    uiSound('move');
    if (c === 'up' || c === 'down') {
      this.fr = (this.fr + (c === 'up' ? -1 : 1) + this.grid.length) % this.grid.length;
      this.fc = Math.min(this.fc, this.grid[this.fr].length - 1);
    } else {
      const n = this.grid[this.fr].length;
      this.fc = Math.max(0, Math.min(n - 1, this.fc + (c === 'left' ? -1 : 1)));
    }
    this.showFocus();
  }

  private onKey(e: KeyboardEvent): void {
    if (this.hooks.capturing()) return;
    const t = e.target as HTMLElement | null;
    if (t?.matches?.('input, textarea, select')) return;
    const c = KEYS[e.code];
    if (!c) return;
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat || c === 'up' || c === 'down') this.nav(c);
  }

  private showFocus(): void {
    for (const el of this.box.querySelectorAll('.focus')) el.classList.remove('focus');
    if (!this.padFocus) return;
    this.fr = Math.min(this.fr, this.grid.length - 1);
    const row = this.grid[this.fr];
    if (!row) return;
    this.fc = Math.min(this.fc, row.length - 1);
    const el = row[this.fc];
    el.classList.add('focus');
    el.scrollIntoView({ block: 'nearest' });
  }

  /** Re-renders only when the content actually changed (keeps clicks, hover and scroll stable). */
  refresh(): void {
    if (!this.renderFn) return;
    const c = this.renderFn();
    this.content = c;
    const sig = JSON.stringify(c, (_k, v) => (typeof v === 'function' ? undefined : v));
    if (sig === this.sig) return;
    // The same screen redrawn (a setting switched, a key rebound) keeps its place in the list.
    const view = `${c.title}/${c.tabs?.find((t) => t.active)?.label ?? ''}`;
    const scroll = this.sig && view === this.view ? this.box.querySelector('.mm-body')?.scrollTop ?? 0 : 0;
    this.view = view;
    this.sig = sig;
    this.grid = [];
    this.box.innerHTML = '';
    const top = document.createElement('div');
    top.className = 'tr-top';
    top.innerHTML = '<div class="tr-title"><h2></h2><span></span></div><button class="tr-leave" type="button"></button>';
    top.querySelector('h2')!.textContent = c.title;
    top.querySelector('span')!.textContent = c.subtitle ?? '';
    const out = top.querySelector<HTMLButtonElement>('.tr-leave')!;
    out.textContent = c.closeText ?? 'Close';
    out.addEventListener('click', () => this.nav('back'));
    this.box.appendChild(top);
    if (c.tabs) this.box.appendChild(this.tabs(c.tabs));
    const body = document.createElement('div');
    body.className = 'mm-body';
    const appendRows = (rows: MenuRow[]) => {
      let group = '';
      for (const r of rows) {
        if (r.group && r.group !== group) {
          group = r.group;
          const g = document.createElement('div');
          g.className = 'mm-group';
          g.textContent = group;
          body.appendChild(g);
        }
        body.appendChild(this.row(r));
      }
    };
    if (c.leadingRows) appendRows(c.leadingRows);
    if (c.html) body.insertAdjacentHTML('beforeend', c.html);
    appendRows(c.rows);
    this.box.appendChild(body);
    body.scrollTop = scroll;
    this.showFocus();
  }

  private tabs(tabs: MenuTab[]): HTMLElement {
    const bar = document.createElement('nav');
    bar.className = 'mm-tabs';
    const focusables: HTMLElement[] = [];
    for (const t of tabs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `mm-tab${t.active ? ' on' : ''}`;
      b.textContent = t.label;
      b.addEventListener('click', () => { if (!t.active) uiSound('move'); t.onClick(); });
      bar.appendChild(b);
      focusables.push(b);
    }
    this.grid.push(focusables);
    if (this.fresh) this.fc = Math.max(0, tabs.findIndex((t) => t.active));
    return bar;
  }

  private row(r: MenuRow): HTMLElement {
    const row = document.createElement('div');
    row.className = `mm-row${r.disabled ? ' disabled' : ''}${r.slots ? ' slotted' : ''}${r.onClick && !r.disabled && !r.slots ? ' act' : ''}`;
    const nm = document.createElement('div');
    nm.className = 'mm-nm';
    nm.textContent = r.name;
    if (r.sub) { const s = document.createElement('small'); s.textContent = r.sub; nm.appendChild(s); }
    row.appendChild(nm);
    if (r.price) {
      const pr = document.createElement('div');
      pr.className = `mm-pr${r.affordable === false ? ' no' : ''}`;
      pr.textContent = r.price;
      row.appendChild(pr);
    }
    if (r.slots) {
      const focusables: HTMLElement[] = [];
      for (const s of r.slots) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `mm-slot${s.active ? ' on' : ''}${s.empty ? ' empty' : ''}${s.onClick ? '' : ' fixed'}`;
        b.textContent = s.text;
        row.appendChild(b);
        if (!s.onClick) { b.disabled = true; continue; }
        b.addEventListener('click', s.onClick);
        focusables.push(b);
      }
      if (!r.disabled && focusables.length) this.grid.push(focusables);
    } else if (r.onClick && !r.disabled) {
      const act = r.onClick;
      row.addEventListener('click', () => { uiSound('choose'); act(); });
      this.grid.push([row]);
    }
    return row;
  }
}
