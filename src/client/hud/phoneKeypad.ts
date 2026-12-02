// The phone's keypad (hud/phone.ts): dial any number. The number keys type, Backspace rubs one out,
// Enter calls; on a controller the D-pad walks the keys and A presses them. A number the universe
// lists as a cheat code works it (server systems/cheats.ts); anything else isn't in service.
import type { NavCmd } from '../game/input';

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
const LETTERS: Record<string, string> = { 2: 'ABC', 3: 'DEF', 4: 'GHI', 5: 'JKL', 6: 'MNO', 7: 'PQRS', 8: 'TUV', 9: 'WXYZ', 0: '+' };
/** The Call button's place after the twelve keys. */
const CALL = KEYS.length;
const MAX = 11;

/** Digits as a number's written: 435-555-0100. */
export const dashed = (d: string) => d.length > 7 ? `${d.slice(0, 3)}-${d.slice(3, 6)}-${d.slice(6)}` : d.length > 3 ? `${d.slice(0, 3)}-${d.slice(3)}` : d;

export class Keypad {
  digits = '';
  sel = 4;
  /** Dials the number (the phone sends it and shows the call). */
  call: (number: string) => void = () => {};

  reset(): void { this.digits = ''; this.sel = 4; }

  /** A key typed on the keyboard; true if the keypad took it. */
  key(e: KeyboardEvent): boolean {
    const m = /^(?:Digit|Numpad)(\d)$/.exec(e.code);
    if (m) { this.press(m[1]); return true; }
    if (e.code === 'Enter' || e.code === 'NumpadEnter') { this.dial(); return true; }
    if (e.code === 'Backspace' && this.digits) { this.digits = this.digits.slice(0, -1); return true; }
    return false;
  }

  /** The D-pad and A; 'back' (with nothing typed) is the phone's to go home. False if not taken. */
  nav(c: NavCmd): boolean {
    const s = this.sel;
    if (c === 'ok') { if (s === CALL) this.dial(); else this.press(KEYS[s]); return true; }
    if (c === 'back') { if (!this.digits) return false; this.digits = this.digits.slice(0, -1); return true; }
    if (c === 'left' && s < CALL) this.sel = s % 3 ? s - 1 : s + 2;
    else if (c === 'right' && s < CALL) this.sel = s % 3 === 2 ? s - 2 : s + 1;
    else if (c === 'up') this.sel = s === CALL ? 10 : s < 3 ? CALL : s - 3;
    else if (c === 'down') this.sel = s === CALL ? 1 : s >= 9 ? CALL : s + 3;
    else return false;
    return true;
  }

  private press(k: string): void { if (this.digits.length < MAX && /\d/.test(k)) this.digits += k; }

  private dial(): void { if (this.digits.length >= 7) { this.call(dashed(this.digits)); this.reset(); } }

  draw(box: HTMLElement, redraw: () => void): void {
    box.innerHTML = `<div class="ph-dial">${dashed(this.digits) || '&nbsp;'}</div><div class="ph-keys"></div>`;
    const grid = box.querySelector('.ph-keys')!;
    const button = (i: number, html: string, cls: string) => {
      const b = document.createElement('button');
      b.className = `${cls}${i === this.sel ? ' on' : ''}`;
      b.tabIndex = -1;
      b.innerHTML = html;
      b.addEventListener('click', () => { this.sel = i; this.nav('ok'); redraw(); });
      return b;
    };
    KEYS.forEach((k, i) => grid.appendChild(button(i, `${k}<small>${LETTERS[k] ?? '&nbsp;'}</small>`, 'ph-key')));
    box.appendChild(button(CALL, 'Call', 'ph-key ph-call-key'));
  }
}
