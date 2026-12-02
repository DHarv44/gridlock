// The other players in the room, as the phone's contacts show them (hud/phone.ts), and the screen
// for one of them: ask them to join your crew, say yes or no when they've asked you, or leave the
// crew you're both in. The server decides it all (server game/systems/crews.ts).
import type { NavCmd } from '../game/input';

/** A player as listed: [id, name, colour, in your crew, has asked you]. A negative id is a
 *  crewmate who isn't in the room (crews are saved with the room). */
type Row = [number, string, string, number, number];
export type CrewSend = (m: { t: 'crew'; op: 'invite' | 'accept' | 'decline' | 'leave'; id?: number }) => void;

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** A player's contact id (the phone's contacts mix them with gangs and people). */
export const PLAYER = 'player:';

export class CrewApp {
  private list: Row[] = [];
  private viewing = 0;
  private sel = 0;

  constructor(private send: CrewSend) {}

  set(list: Row[]): void { this.list = list; }

  /** Contact ids, crew first. */
  ids(): string[] { return [...this.list].sort((a, b) => b[3] - a[3] || b[4] - a[4]).map((r) => PLAYER + r[0]); }

  private row(id: string | number): Row | undefined {
    const n = typeof id === 'number' ? id : Number(id.slice(PLAYER.length));
    return this.list.find((r) => r[0] === n);
  }
  name(id: string): string | undefined { return this.row(id)?.[1]; }
  color(id: string): string | undefined { return this.row(id)?.[2]; }
  /** What the contacts list says beside them. */
  tag(id: string): string {
    const r = this.row(id);
    return !r ? '' : r[4] ? 'Asked you' : r[3] ? (r[0] < 0 ? 'Crew · away' : 'Crew') : 'Player';
  }

  /** Looks at one player (their contact id). */
  open(id: string): void { this.viewing = Number(id.slice(PLAYER.length)); this.sel = 0; }

  /** The choices for the one being looked at. */
  private choices(): [string, () => void][] {
    const r = this.row(this.viewing);
    if (!r) return [];
    const id = r[0];
    if (r[4]) return [['Join their crew', () => this.send({ t: 'crew', op: 'accept', id })], ['Say no', () => this.send({ t: 'crew', op: 'decline', id })]];
    if (r[3]) return [['Leave the crew', () => this.send({ t: 'crew', op: 'leave' })]];
    return [['Ask to join your crew', () => this.send({ t: 'crew', op: 'invite', id })]];
  }

  /** The D-pad and A; false when 'back' leaves the screen (back to contacts). */
  nav(c: NavCmd): boolean {
    if (c === 'back') return false;
    const n = this.choices().length;
    if (c === 'ok') this.choices()[this.sel]?.[1]();
    else if (n && (c === 'down' || c === 'right')) this.sel = (this.sel + 1) % n;
    else if (n && (c === 'up' || c === 'left')) this.sel = (this.sel - 1 + n) % n;
    return true;
  }

  draw(box: HTMLElement, redraw: () => void): void {
    const r = this.row(this.viewing);
    if (!r) { box.innerHTML = '<div class="ph-title">Contacts</div><p class="ph-empty">They\'ve left.</p>'; return; }
    const status = r[4] ? `${esc(r[1])} wants you in their crew.` : r[3] ? (r[0] < 0 ? 'In your crew. Not here right now.' : 'In your crew.') : 'Not in your crew.';
    box.innerHTML = `<div class="ph-call"><small>${status}</small><b style="color:${r[2]}">${esc(r[1])}</b></div><div class="ph-call-btns"></div>`;
    const btns = box.querySelector('.ph-call-btns')!;
    this.choices().forEach(([label, act], i) => {
      const el = document.createElement('button');
      el.className = `ph-row${i === this.sel ? ' on' : ''}${label === 'Say no' || label === 'Leave the crew' ? ' ph-decline' : ' ph-answer'}`;
      el.textContent = label;
      el.tabIndex = -1;
      el.addEventListener('click', () => { this.sel = i; act(); redraw(); });
      btns.appendChild(el);
    });
  }
}
