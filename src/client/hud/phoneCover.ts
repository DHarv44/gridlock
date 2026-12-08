// The phone's Insurance app (hud/phone.ts): claims on your destroyed cars first (pay the excess and
// the replacement is ready to call from the Cars app a little later), then the cars you own, every
// one insured. The server decides (systems/insurance.ts); the excess from shared/cover.ts.
import { RULES, VEHICLES } from '../../shared/packs';
import { MAX_GARAGE_CARS } from '../../shared/cover';
import type { CarCover } from '../../shared/packs/characters';
import type { NavCmd } from '../game/input';

export type CoverSend = { t: 'cover'; op: 'buy' | 'claim'; n: number };
interface Row { name: string; tag: string; act?: () => void }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const $ = (n: number) => `$${n.toLocaleString('en-US')}`;
const count = (list: number[], vi: number) => list.filter((x) => x === vi).length;
const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

export class CoverApp {
  private sel = 0;
  private shown = '';

  constructor(private send: (m: CoverSend) => void, private garage: () => number[], private cover: () => CarCover | undefined) {}

  reset(): void { this.sel = 0; }

  private rows(): Row[] {
    const c = this.cover() ?? { insured: [], claims: [] }, garage = this.garage(), now = Date.now();
    const readyTag = (ready: number) => ready > now ? `Ready in ${clock(ready - now)}`
      : garage.length >= MAX_GARAGE_CARS ? 'Garage full · replacement waiting' : 'Ready';
    const rows: Row[] = c.claims.map(([vi, fee, ready], k) => ({
      name: VEHICLES[vi]?.name ?? 'Car',
      tag: ready ? readyTag(ready) : `Claim · ${fee ? $(fee) : 'covered'}`,
      act: ready ? undefined : () => this.send({ t: 'cover', op: 'claim', n: k }),
    }));
    // Every car you own is insured (server systems/insurance.ts).
    for (const vi of [...new Set(garage)]) {
      const n = count(garage, vi);
      rows.push({ name: `${VEHICLES[vi]?.name ?? 'Car'}${n > 1 ? ` ×${n}` : ''}`, tag: 'Insured' });
    }
    return rows;
  }

  /** Every frame while it's on screen: true when what it shows has changed (a countdown, a claim). */
  tick(): boolean {
    const now = this.rows().map((r) => r.tag).join('|') + this.garage().join(',');
    if (now === this.shown) return false;
    this.shown = now;
    return true;
  }

  /** The D-pad and A; false when 'back' leaves the app (the phone goes home). */
  nav(c: NavCmd): boolean {
    if (c === 'back') return false;
    const rows = this.rows(), n = rows.length;
    if (c === 'ok') rows[this.sel]?.act?.();
    else if (n && (c === 'down' || c === 'right')) this.sel = (this.sel + 1) % n;
    else if (n && (c === 'up' || c === 'left')) this.sel = (this.sel - 1 + n) % n;
    return true;
  }

  draw(box: HTMLElement, redraw: () => void): void {
    const rows = this.rows();
    this.sel = Math.min(this.sel, Math.max(0, rows.length - 1));
    box.innerHTML = `<div class="ph-title">${esc(RULES.insurer?.name ?? 'Insurance')}</div>`;
    if (!rows.length) box.insertAdjacentHTML('beforeend', '<p class="ph-empty">You don\'t own a car to insure.</p>');
    rows.forEach((r, i) => {
      const el = document.createElement('button');
      el.className = `ph-row${i === this.sel ? ' on' : ''}${r.act ? '' : ' off'}`;
      el.innerHTML = `<span>${esc(r.name)}</span><em>${esc(r.tag)}</em>`;
      el.tabIndex = -1;
      el.addEventListener('click', () => { this.sel = i; r.act?.(); redraw(); });
      box.appendChild(el);
    });
  }
}
