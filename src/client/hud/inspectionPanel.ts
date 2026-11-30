import type { Inspection } from '../../shared/protocol';

export class InspectionPanel {
  private panel = document.createElement('aside');

  constructor() {
    this.panel.className = 'inspection-panel';
    this.panel.setAttribute('aria-label', 'Selected person or vehicle');
    this.panel.hidden = true;
    document.getElementById('hud')!.append(this.panel);
  }

  show(info: Inspection | null): void {
    this.panel.hidden = !info;
    if (!info) return;
    const heading = document.createElement('h2');
    heading.textContent = info.title;
    const details = document.createElement('dl');
    for (const [label, value] of info.rows) {
      const term = document.createElement('dt'), description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value;
      details.append(term, description);
    }
    this.panel.replaceChildren(heading, details);
  }

  remove(): void { this.panel.remove(); }
}
