// The phone's market apps (hud/phone.ts): Homes (homes for sale and yours: server game/housing.ts)
// and Business (firms for sale near you and yours, with their staff and what they clear a day:
// server game/firmBook.ts). Pick one to see it, put it on the map, buy it or sell yours.
import { RULES } from '../../shared/packs';
import type { FirmListing, HomeListing } from '../../shared/protocol';
import type { NavCmd } from '../game/input';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const $ = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(n).toLocaleString('en-US')}`;

interface Item { id: number; x: number; y: number; price: number; mine?: boolean }
interface Shape<T extends Item> {
  title: string;
  empty: string;
  /** Which it lists (yours stay first). */
  keep: (item: T) => boolean;
  /** After yours (default: as sent). */
  order?: (a: T, b: T) => number;
  row: (item: T) => string;
  head: (item: T) => string;
  /** The button: buy or sell, or null when it can't be had. */
  button: (item: T) => string | null;
  act: (item: T) => void;
}

export class MarketApp<T extends Item> {
  private list: T[] = [];
  private sel = 0;
  /** The one being looked at (its id), or the list. */
  private viewing: number | null = null;
  /** Puts a waypoint on the map (the game's). */
  mark: (x: number, y: number) => void = () => {};

  constructor(private shape: Shape<T>) {}

  setList(list: T[]): void {
    this.list = list.filter(this.shape.keep).sort((a, b) => Number(!!b.mine) - Number(!!a.mine) || (this.shape.order?.(a, b) ?? 0));
    if (this.viewing !== null && !this.current()) this.viewing = null;
    this.sel = Math.min(this.sel, Math.max(0, this.rows() - 1));
  }

  reset(): void { this.sel = 0; this.viewing = null; }

  private current(): T | undefined { return this.list.find((h) => h.id === this.viewing); }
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
      const item = this.list[i];
      if (item) { this.viewing = item.id; this.sel = 0; }
      return;
    }
    const item = this.current();
    if (!item) return;
    if (i === 1 || !this.shape.button(item)) this.mark(item.x, item.y);
    else this.shape.act(item);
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
    const item = this.current();
    if (!item) {
      box.innerHTML = `<div class="ph-title">${esc(this.shape.title)}</div>`;
      if (!this.list.length) box.insertAdjacentHTML('beforeend', `<p class="ph-empty">${esc(this.shape.empty)}</p>`);
      this.list.forEach((it, i) => box.appendChild(row(i, this.shape.row(it))));
      return;
    }
    box.innerHTML = this.shape.head(item);
    const button = this.shape.button(item);
    if (button) box.appendChild(row(0, button));
    box.appendChild(row(button ? 1 : 0, 'Show on map'));
  }
}

/** Homes for sale, cheapest first, and yours. */
export function homesApp(send: (m: { t: 'home'; op: 'buy' | 'sell'; id: number }) => void): MarketApp<HomeListing> {
  return new MarketApp<HomeListing>({
    title: 'Homes', empty: 'Nothing on the market right now. Homes come up when a household moves out.',
    keep: (h) => !!h.mine || !h.owner,
    order: (a, b) => a.price - b.price,
    row: (h) => `<span class="ph-from">${h.mine ? 'Your home · ' : ''}${esc(h.zone)}<small>${h.area} m²</small></span><em>${$(h.price)}</em>`,
    head: (h) => `<div class="ph-title">${esc(h.zone)}</div><div class="ph-balance"><small>Lot ${h.lot}, unit ${h.unit} · ${h.area} m²</small><b>${$(h.price)}</b></div>`,
    button: (h) => (h.mine ? `Sell<em>${$(Math.round(h.price * RULES.homeSellBack))}</em>` : `Buy<em>${$(h.price)}</em>`),
    act: (h) => send({ t: 'home', op: h.mine ? 'sell' : 'buy', id: h.id }),
  });
}

/** Your firms, then those for sale near you. */
export function firmsApp(send: (m: { t: 'firm'; op: 'buy' | 'sell'; id: number }) => void): MarketApp<FirmListing> {
  return new MarketApp<FirmListing>({
    title: 'Business', empty: 'No businesses for sale near here.',
    keep: () => true,
    row: (f) => `<span class="ph-from">${esc(f.name)}<small>${f.mine ? 'Yours · ' : ''}${esc(f.trade)} · ${f.staff} staff</small></span><em>${$(f.price)}</em>`,
    head: (f) => `<div class="ph-title">${esc(f.name)}</div>` +
      `<div class="ph-balance"><small>${esc(f.trade)} · ${esc(f.zone)}, lot ${f.lot}${f.suite > 1 ? ', suite ' + f.suite : ''}</small><b>${f.staff} staff</b></div>` +
      `<div class="ph-balance"><small>Clears a day at full staff</small><b>${$(f.net)}</b></div>` +
      `<div class="ph-balance"><small>Owner</small><b>${f.mine ? 'You' : esc(f.owner)}</b></div>`,
    button: (f) => (f.mine ? `Sell<em>${$(f.price)}</em>` : f.buy ? `Buy<em>${$(f.price)}</em>` : null),
    act: (f) => send({ t: 'firm', op: f.mine ? 'sell' : 'buy', id: f.id }),
  });
}
