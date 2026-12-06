// Doing time (Jail Time: shared/hardcore.ts, server systems/jail.ts): a small booking slip under the
// wanted stars while you're inside (the sentence, and the time left counting down), and the full
// charge sheet in the game's menu box when you use your cell: each charge with its count, the
// stars you were caught at, the sentence and the time left. The sentence comes from the server's
// 'fate' message, which the browser also keeps with the character (lobby/characterStore.ts).
import { chargeLines, GAME_DAY_MS, type Sentence } from '../../shared/hardcore';
import type { Rect } from '../../shared/math';
import type { City, Place } from '../../shared/world/cityTypes';
import { bailRows, ownBail } from './bailRows';
import type { MenuContent, MenuRow } from './menuModal';
import './chargeSheet.css';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Time left in game time, as a sentence is counted: "2 days 16 hrs", "5 hrs", "40 min". */
export function timeLeft(until: number, now = Date.now()): string {
  const days = Math.max(0, until - now) / GAME_DAY_MS;
  const d = Math.floor(days), h = Math.floor((days - d) * 24), m = Math.floor((days * 24 * 60) % 60);
  if (d) return `${plural(d, 'day', 'days')}${h ? ` ${plural(h, 'hr', 'hrs')}` : ''}`;
  return h ? plural(h, 'hr', 'hrs') : `${Math.max(1, m)} min`;
}

/** The same, in real time: "about 64 min", "about 5 hr 36 min". */
export function realLeft(until: number, now = Date.now()): string {
  const m = Math.max(1, Math.ceil((until - now) / 60000));
  return m < 90 ? `about ${m} min` : `about ${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}`;
}

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;
const inRect = (r: Rect, x: number, y: number) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1;

export class JailCard {
  /** The sentence you're serving, or null (free). */
  sentence: Sentence | null = null;
  private root = document.createElement('div');
  private left: HTMLElement;
  private real: HTMLElement;
  private shown = '';
  /** Your cell as a place to use (game/interact.ts, verb 'cell'), while you're standing in it. */
  private spot: Place | null = null;
  /** The sheet's asking whether you're sure you'll check out (server/checkOut.ts). */
  private asking = false;
  /** Checks out, for good (game.ts sends it). */
  onCheckOut: () => void = () => {};

  constructor(parent: HTMLElement, private city: City) {
    this.root.className = 'jail-slip';
    this.root.hidden = true;
    this.root.innerHTML = '<b></b><span class="js-days"></span><span class="js-left"><i>Out in</i> <em></em><small></small></span>';
    this.left = this.root.querySelector('em')!;
    this.real = this.root.querySelector('small')!;
    parent.appendChild(this.root);
  }

  /** The jail's name (the city's interior the sentence is served in). */
  private jailName(): string {
    const k = this.sentence?.jail;
    return (k !== undefined ? this.city.interiors[k]?.place.name : undefined) ?? 'Jail';
  }

  set(s: Sentence | null): void {
    this.sentence = s && s.until > Date.now() ? s : null;
    this.root.hidden = !this.sentence;
    this.shown = '';
    if (!this.sentence) return;
    this.root.querySelector('b')!.textContent = this.jailName();
    this.root.querySelector('.js-days')!.textContent = `Sentence ${days(this.sentence.days)}`;
  }

  /** Every frame: the time left (true when it's moved on a second). */
  update(): void {
    if (!this.sentence) return;
    const t = timeLeft(this.sentence.until), r = realLeft(this.sentence.until);
    if (t + r === this.shown) return;
    this.shown = t + r;
    this.left.textContent = t;
    this.real.textContent = r;
  }

  /** Your cell, while you're inside and standing in it (any locked cell: the server may have moved
   *  you to a free one). */
  cellAt(x: number, y: number): Place | null {
    if (!this.sentence) return null;
    for (const i of this.city.interiors) {
      const c = i.cells?.find((r) => inRect(r, x, y));
      if (!c) continue;
      const cx = (c.x0 + c.x1) / 2, cy = (c.y0 + c.y1) / 2;
      if (this.spot?.x !== cx || this.spot.y !== cy) this.spot = { id: -1, lot: -1, verb: 'cell', spec: -1, x: cx, y: cy, name: 'Charge sheet' };
      return this.spot;
    }
    return null;
  }

  /** The charge sheet as it opens (not still asking). */
  opened(): void { this.asking = false; }

  /** The charge sheet, in the menu box; your bail on it, paid from `bank` (hud/bailRows.ts), and
   *  checking out early, asked once. */
  sheet(bank: number): MenuContent {
    const s = this.sentence;
    if (!s) return { title: 'Charge sheet', subtitle: 'Time served', rows: [] };
    if (this.asking) return { title: 'Check out early?', subtitle: this.jailName(), closeText: '✕', rows: [
      { name: 'Check out', sub: 'This character\'s done for good. Everything they own stays behind.', onClick: () => { this.asking = false; this.onCheckOut(); } },
      { name: 'Not now', onClick: () => { this.asking = false; } },
    ] };
    const charges = chargeLines(s.charges);
    const rows: MenuRow[] = charges.length
      ? charges.map((c) => ({ name: c.label, fixed: `×${c.n}`, group: 'Charges' }))
      : [{ name: 'No felonies charged', group: 'Charges', disabled: true }];
    if (s.stars) rows.push({ name: 'Wanted when caught', fixed: '★'.repeat(s.stars), group: 'Charges' });
    rows.push(
      { name: 'Sentence', fixed: days(s.days), group: 'Time' },
      { name: 'Time left', ticking: () => timeLeft(s.until), tickingSub: () => realLeft(s.until), group: 'Time' },
    );
    const own = ownBail();
    if (own) rows.push(...bailRows(own, bank, `Bail · ${bank.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })} in the bank`));
    rows.push({ name: 'Check out early', gap: true, onClick: () => { this.asking = true; } });
    return { title: 'Charge sheet', subtitle: this.jailName(), closeText: '✕', rows };
  }
}
