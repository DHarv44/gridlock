// The info card (hud/inspectionPanel.ts): for whoever or whatever was clicked in the top view, or
// looked at by holding the action button (game/actionHold.ts). The server is asked about it once a
// second while it's up; a held look's card stays a few seconds after the button is let go.
import type { C2S, Inspection, InspectionTarget } from '../../shared/protocol';
import { InspectionPanel } from '../hud/inspectionPanel';
import type { EntityStore } from '../net/entities';

/** A held look's card stays this long (ms) after the button is let go. */
const KEEP_MS = 3000;

export class Inspect {
  private panel = new InspectionPanel();
  private selected: InspectionTarget | null = null;
  private askAfter = 0;
  /** When a held look's card goes (performance.now()); Infinity while it's held, or for a click's. */
  private until = Infinity;

  constructor(private store: EntityStore, private send: (m: C2S) => void) {}

  /** Shows the card for `t` (null closes it). */
  pick(t: InspectionTarget | null): void {
    this.selected = t;
    this.panel.show(null);
    this.askAfter = 0;
    this.until = Infinity;
    this.refresh();
  }

  /** The look's button let go: its card goes a few seconds later. */
  letGo(): void {
    if (this.selected) this.until = performance.now() + KEEP_MS;
  }

  /** Each snapshot: closes the card once what it's about is gone (or a look's time is up), else asks again. */
  refresh(): void {
    if (!this.selected) return;
    const now = performance.now();
    if (now > this.until || (this.selected.kind === 'entity' && !this.store.all.has(this.selected.id))) this.pick(null);
    else if (now >= this.askAfter) {
      this.send({ t: 'inspect', ...this.selected });
      this.askAfter = now + 1000;
    }
  }

  /** The server's answer. */
  answer(m: { kind?: InspectionTarget['kind']; id: number; info: Inspection | null }): void {
    if (!this.selected || m.id !== this.selected.id || (m.kind ?? 'entity') !== this.selected.kind) return;
    this.panel.show(m.info);
    if (!m.info) this.selected = null;
  }

  remove(): void { this.panel.remove(); }
}
