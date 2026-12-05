// The phone's delivery app (packs ServiceSpec.rovers.shop: Bayhaven's Swiftbox; hud/phone.ts): what's
// on it, each at its price with the delivery fee. Pick one and a sidewalk robot brings it to you
// (server systems/roverOrders.ts, which texts you when it's on its way).
import { ITEMS, itemIndex, SERVICES } from '../../shared/packs';
import type { RoverShop } from '../../shared/packs/types';
import type { NavCmd } from '../game/input';

export type OrderSend = { t: 'order'; item: string };

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

/** The fleet's app, if the universe has one. */
export const orderShop = (): RoverShop | undefined => SERVICES.find((s) => s.rovers?.shop)?.rovers?.shop;

export class OrdersApp {
  private sel = 0;
  /** An order's on its way with this robot (S2C orderOut): the rows can't be picked till it's over. */
  out = '';

  constructor(private send: (m: OrderSend) => void) {}

  /** Orders the row: one at a time, so not while one's out. */
  private order(id: string): void { if (!this.out) this.send({ t: 'order', item: id }); }

  reset(): void { this.sel = 0; }

  private rows(): { id: string; name: string; price: number }[] {
    const shop = orderShop();
    if (!shop) return [];
    return shop.items.flatMap((id) => {
      const spec = ITEMS[itemIndex(id)];
      return spec?.price ? [{ id, name: spec.name, price: spec.price + shop.fee }] : [];
    });
  }

  /** Nothing on it changes by itself. */
  tick(): boolean { return false; }

  /** The D-pad and A; false when 'back' leaves the app (the phone goes home). */
  nav(c: NavCmd): boolean {
    if (c === 'back') return false;
    const rows = this.rows(), n = rows.length;
    if (c === 'ok' && rows[this.sel]) this.order(rows[this.sel].id);
    else if (n && (c === 'down' || c === 'right')) this.sel = (this.sel + 1) % n;
    else if (n && (c === 'up' || c === 'left')) this.sel = (this.sel - 1 + n) % n;
    return true;
  }

  draw(box: HTMLElement, redraw: () => void): void {
    const rows = this.rows();
    this.sel = Math.min(this.sel, Math.max(0, rows.length - 1));
    box.innerHTML = `<div class="ph-title">${esc(orderShop()?.app ?? 'Orders')}</div>`
      + (this.out ? `<div class="ph-empty">On its way with ${esc(this.out)}</div>` : '');
    rows.forEach((r, i) => {
      const el = document.createElement('button');
      el.className = `ph-row${i === this.sel ? ' on' : ''}${this.out ? ' off' : ''}`;
      el.innerHTML = `<span>${esc(r.name)}</span><em>$${r.price}</em>`;
      el.tabIndex = -1;
      el.addEventListener('click', () => { this.sel = i; this.order(r.id); redraw(); });
      box.appendChild(el);
    });
  }
}
