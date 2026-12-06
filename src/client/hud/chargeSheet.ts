// Doing time (Jail Time: shared/hardcore.ts, server systems/jail.ts): a small booking slip under the
// wanted stars while you're inside (the sentence, and the time left counting down), and the full
// charge sheet in the game's menu box when you use your cell: each charge with its count, the
// stars you were caught at, the sentence and the time left. The sentence comes from the server's
// 'fate' message, which the browser also keeps with the character (lobby/characterStore.ts).
import { chargeLines, type Sentence } from '../../shared/hardcore';
import type { Rect } from '../../shared/math';
import type { City, Place } from '../../shared/world/cityTypes';
import type { MenuContent, MenuRow } from './menuModal';
import './chargeSheet.css';

/** Time left, real time: "1:12:04", "4:09". */
export function timeLeft(until: number, now = Date.now()): string {
  const s = Math.max(0, Math.ceil((until - now) / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`;
const inRect = (r: Rect, x: number, y: number) => x > r.x0 && x < r.x1 && y > r.y0 && y < r.y1;

export class JailCard {
  /** The sentence you're serving, or null (free). */
  sentence: Sentence | null = null;
  private root = document.createElement('div');
  private left: HTMLElement;
  private shown = '';
  /** Your cell as a place to use (game/interact.ts, verb 'cell'), while you're standing in it. */
  private spot: Place | null = null;

  constructor(parent: HTMLElement, private city: City) {
    this.root.className = 'jail-slip';
    this.root.hidden = true;
    this.root.innerHTML = '<b></b><span class="js-days"></span><span class="js-left"><i>Out in</i> <em></em></span>';
    this.left = this.root.querySelector('em')!;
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
  update(): boolean {
    if (!this.sentence) return false;
    const t = timeLeft(this.sentence.until);
    if (t === this.shown) return false;
    this.shown = t;
    this.left.textContent = t;
    return true;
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

  /** The charge sheet, in the menu box. */
  sheet(): MenuContent {
    const s = this.sentence;
    if (!s) return { title: 'Charge sheet', subtitle: 'Time served', rows: [] };
    const charges = chargeLines(s.charges);
    const rows: MenuRow[] = charges.length
      ? charges.map((c) => ({ name: c.label, fixed: `×${c.n}`, group: 'Charges' }))
      : [{ name: 'No felonies charged', group: 'Charges', disabled: true }];
    if (s.stars) rows.push({ name: 'Wanted when caught', fixed: '★'.repeat(s.stars), group: 'Charges' });
    rows.push(
      { name: 'Sentence', fixed: days(s.days), group: 'Time' },
      { name: 'Time left', fixed: timeLeft(s.until), group: 'Time' },
    );
    return { title: 'Charge sheet', subtitle: this.jailName(), closeText: '✕', rows };
  }
}
