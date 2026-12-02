import type { Inspection } from '../../shared/protocol';

export class InspectionPanel {
  private panel = document.createElement('aside');

  constructor() {
    this.panel.className = 'inspection-panel';
    this.panel.setAttribute('aria-label', 'Selected person, vehicle, or building');
    this.panel.hidden = true;
    document.getElementById('hud')!.append(this.panel);
  }

  show(info: Inspection | null): void {
    if (!info) {
      this.panel.scrollTop = 0;
      this.panel.hidden = true;
      return;
    }
    this.panel.hidden = false;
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
