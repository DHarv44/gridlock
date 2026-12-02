// The phone's Bag app (hud/phone.ts): what you're carrying (server game/items), with what's around
// you to use it on: an offer from someone, a parked car's trunk you're at, the stash at a place of
// yours. Pick an item to use, stash, give, sell to someone beside you, or drop it.
import { ITEMS } from '../../shared/packs';
import type { BagRow, BagView, ItemOp } from '../../shared/protocol';
import type { NavCmd } from '../game/input';
import { itemNote } from './itemRows';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const $ = (n: number) => `$${n.toLocaleString('en-US')}`;
const specOf = (r: BagRow) => ITEMS.find((it) => it.id === r.id);
const nameOf = (r: BagRow) => `${specOf(r)?.name ?? r.id}${r.car ? ` (${r.car})` : ''}`;
/** What it does, and whether it's yours to keep (bought: it stays with you when you die). */
const noteOf = (r: BagRow) => { const s = specOf(r); return [s ? itemNote(s) : '', r.bought ? 'bought' : ''].filter(Boolean).join(' · '); };

export type ItemSend = (m: { t: 'item'; op: ItemOp; slot?: number; n?: number; to?: number; price?: number; vid?: number }) => void;
interface Entry { html: string; act?: () => void }

export class BagApp {
  private view: BagView | null = null;
  private sel = 0;
  /** The row being looked at: in the bag or the stash. */
  private looking: { from: 'bag' | 'stash'; slot: number } | null = null;

  constructor(private send: ItemSend) {}

  set(v: BagView): void {
    this.view = v;
    if (this.looking && !this.row()) this.looking = null;
    this.sel = Math.min(this.sel, Math.max(0, this.entries().length - 1));
  }

  reset(): void { this.sel = 0; this.looking = null; }

  private row(): BagRow | undefined {
    const l = this.looking, v = this.view;
    return l && v ? (l.from === 'bag' ? v.items : v.stash?.items ?? [])[l.slot] : undefined;
  }

  private entries(): Entry[] {
    const v = this.view;
    if (!v) return [];
    const r = this.row(), l = this.looking;
    if (r && l) {
      const spec = specOf(r), slot = l.slot, all = r.n;
      if (l.from === 'stash') return [{ html: 'Take one', act: () => this.send({ t: 'item', op: 'unstash', slot }) }, ...(all > 1 ? [{ html: `Take all ${all}`, act: () => this.send({ t: 'item', op: 'unstash', slot, n: all }) }] : [])];
      const out: Entry[] = [];
      if (spec?.use && !('open' in spec.use)) out.push({ html: 'Use', act: () => this.send({ t: 'item', op: 'use', slot }) });
      if (v.stash) out.push({ html: `Stash${all > 1 ? ' all' : ''}<em>${esc(v.stash.name)}</em>`, act: () => this.send({ t: 'item', op: 'stash', slot, n: all }) });
      const price = spec?.value ?? spec?.price ?? 10;
      for (const [id, name] of v.near) {
        out.push({ html: `Give to ${esc(name)}`, act: () => this.send({ t: 'item', op: 'give', slot, to: id }) });
        out.push({ html: `Sell to ${esc(name)}<em>${$(price)}</em>`, act: () => this.send({ t: 'item', op: 'offer', slot, to: id, price }) });
      }
      out.push({ html: 'Drop', act: () => this.send({ t: 'item', op: 'drop', slot }) });
      return out;
    }
    const out: Entry[] = [];
    if (v.offer) {
      const o = v.offer;
      out.push({ html: `<span class="ph-from new">${esc(o.name)} offers<small>${esc(nameOf(o.item))}${o.item.n > 1 ? ' ×' + o.item.n : ''}</small></span><em>Buy ${$(o.price)}</em>`, act: () => this.send({ t: 'item', op: 'accept' }) });
      out.push({ html: 'Turn it down', act: () => this.send({ t: 'item', op: 'decline' }) });
    }
    if (v.trunk) { const vid = v.trunk.vid; out.push({ html: `Open the trunk<em>${esc(v.trunk.name)}</em>`, act: () => this.send({ t: 'item', op: 'trunk', vid }) }); }
    v.items.forEach((r, slot) => out.push({ html: this.line(r), act: () => { this.looking = { from: 'bag', slot }; this.sel = 0; } }));
    if (v.stash) {
      out.push({ html: `<span class="ph-from">Stash · ${esc(v.stash.name)}<small>${v.stash.kg} / ${v.stash.cap} kg</small></span>` });
      v.stash.items.forEach((r, slot) => out.push({ html: this.line(r), act: () => { this.looking = { from: 'stash', slot }; this.sel = 0; } }));
    }
    return out;
  }

  private line(r: BagRow): string {
    return `<span class="ph-from">${esc(nameOf(r))}<small>${esc(noteOf(r))}</small></span><em>${r.n > 1 ? '×' + r.n : ''}</em>`;
  }

  /** The D-pad and A; false when 'back' leaves the app (the phone goes home). */
  nav(c: NavCmd): boolean {
    if (c === 'back') { if (!this.looking) return false; this.looking = null; this.sel = 0; return true; }
    const list = this.entries(), n = list.length;
    if (c === 'ok') list[this.sel]?.act?.();
    else if (n && (c === 'down' || c === 'right')) this.sel = (this.sel + 1) % n;
    else if (n && (c === 'up' || c === 'left')) this.sel = (this.sel - 1 + n) % n;
    return true;
  }

  draw(box: HTMLElement, redraw: () => void): void {
    const v = this.view, r = this.row();
    box.innerHTML = r
      ? `<div class="ph-title">${esc(nameOf(r))}</div><div class="ph-balance"><small>${esc(noteOf(r))}</small><b>${r.n > 1 ? '×' + r.n : ''}</b></div>`
      : `<div class="ph-title">Bag</div><div class="ph-balance"><small>Carrying</small><b>${v?.kg ?? 0} / ${v?.cap ?? 0} kg</b></div>`;
    const list = this.entries();
    if (!r && !v?.items.length && !v?.stash) box.insertAdjacentHTML('beforeend', '<p class="ph-empty">Nothing in your bag.</p>');
    list.forEach((e, i) => {
      const el = document.createElement('button');
      el.className = `ph-row${i === this.sel ? ' on' : ''}`;
      el.innerHTML = e.html;
      el.tabIndex = -1;
      el.disabled = !e.act;
      el.addEventListener('click', () => { this.sel = i; e.act?.(); redraw(); });
      box.appendChild(el);
    });
  }
}
