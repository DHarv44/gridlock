// The phone's Homes app (hud/phone.ts): homes for sale around the city and your own, from the housing
// market (server game/housing.ts). Pick one to see it, put it on the map, buy it or sell yours.
import { RULES } from '../../shared/packs';
import type { HomeListing } from '../../shared/protocol';
import type { NavCmd } from '../game/input';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const $ = (n: number) => `$${n.toLocaleString('en-US')}`;

export class HomesApp {
  private list: HomeListing[] = [];
  private sel = 0;
  /** The home being looked at (its id), or the list. */
  private viewing: number | null = null;
  send: (m: { t: 'home'; op: 'buy' | 'sell'; id: number }) => void = () => {};
  /** Puts a waypoint on the map (the game's). */
  mark: (x: number, y: number) => void = () => {};

  /** Yours first, then what's for sale, cheapest first; others' homes aren't on the market. */
  setList(list: HomeListing[]): void {
    this.list = list.filter((h) => h.mine || !h.owner).sort((a, b) => Number(!!b.mine) - Number(!!a.mine) || a.price - b.price);
    if (this.viewing !== null && !this.current()) this.viewing = null;
    this.sel = Math.min(this.sel, Math.max(0, this.rows() - 1));
  }

  reset(): void { this.sel = 0; this.viewing = null; }

  private current(): HomeListing | undefined { return this.list.find((h) => h.id === this.viewing); }
  private rows(): number { return this.viewing === null ? this.list.length : 2; }

  /** The D-pad and A; false when 'back' leaves the app (the phone goes home). */
  nav(c: NavCmd): boolean {
    if (c === 'back') { if (this.viewing === null) return false; this.viewing = null; this.sel = 0; return true; }
    const n = this.rows();
    if (c === 'ok') this.choose(this.sel);
    else if (n && (c === 'down' || c === 'right')) this.sel = (this.sel + 1) % n;
    else if (n && (c === 'up' || c === 'left')) this.sel = (this.sel - 1 + n) % n;
    return true;
  }

  private choose(i: number): void {
    if (this.viewing === null) {
      const h = this.list[i];
      if (h) { this.viewing = h.id; this.sel = 0; }
      return;
    }
    const h = this.current();
    if (!h) return;
    if (i === 1) this.mark(h.x, h.y);
    else this.send({ t: 'home', op: h.mine ? 'sell' : 'buy', id: h.id });
  }

  draw(box: HTMLElement, redraw: () => void): void {
    const row = (i: number, html: string) => {
      const el = document.createElement('button');
      el.className = `ph-row${i === this.sel ? ' on' : ''}`;
      el.innerHTML = html;
      el.tabIndex = -1;
      el.addEventListener('click', () => { this.sel = i; this.choose(i); redraw(); });
      return el;
    };
    const h = this.current();
    if (!h) {
      box.innerHTML = '<div class="ph-title">Homes</div>';
      if (!this.list.length) box.insertAdjacentHTML('beforeend', '<p class="ph-empty">Nothing on the market right now. Homes come up when a household moves out.</p>');
      this.list.forEach((home, i) => box.appendChild(row(i, `<span class="ph-from">${home.mine ? 'Your home · ' : ''}${esc(home.zone)}<small>${home.area} m²</small></span><em>${$(home.price)}</em>`)));
      return;
    }
    const sale = Math.round(h.price * RULES.homeSellBack);
    box.innerHTML = `<div class="ph-title">${esc(h.zone)}</div>` +
      `<div class="ph-balance"><small>Lot ${h.lot}, unit ${h.unit} · ${h.area} m²</small><b>${$(h.price)}</b></div>`;
    box.appendChild(row(0, h.mine ? `Sell<em>${$(sale)}</em>` : `Buy<em>${$(h.price)}</em>`));
    box.appendChild(row(1, 'Show on map'));
  }
}
