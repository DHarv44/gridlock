// Story comic panels (server verb `panels`): full screen, one at a time, each over the last like a
// page being read; a click or a key turns to the next, or it turns itself once you've had time to
// read it.
import type { StoryPanel } from '../../shared/story/types';
import { panelArt } from './panelArt';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
/** Seconds to look at a panel before it turns by itself. */
const lookTime = (p: StoryPanel) => 2.8 + ((p.caption ?? '') + (p.text ?? '')).length * 0.06;

export class Panels {
  private root = document.createElement('div');
  private generation = 0;
  private cancel?: () => void;
  stop(): void {
    this.generation++;
    this.cancel?.();
    this.root.classList.remove('on');
    this.root.innerHTML = '';
  }

  private turn: (() => void) | null = null;

  constructor(parent: HTMLElement) {
    this.root.className = 'story-panels';
    parent.appendChild(this.root);
    this.root.addEventListener('pointerdown', (e) => { e.preventDefault(); this.next(); });
  }

  get active(): boolean { return this.root.classList.contains('on'); }

  /** Turns to the next panel. */
  next(): void { this.turn?.(); }

  /** Plays the panels (`color`: the mission's, for the drawings); resolves after the last. */
  async play(panels: StoryPanel[], color: string): Promise<void> {
    const generation = ++this.generation;
    this.root.style.setProperty('--story', color);
    this.root.classList.add('on');
    for (const [k, p] of panels.entries()) {
      this.root.innerHTML = `<div class="story-panel">${p.caption ? `<div class="sp-cap">${esc(p.caption)}</div>` : ''}${panelArt(p.art)}<div class="sp-text">${esc(p.text ?? '')}</div></div>`
        + (panels.length > 1 ? `<div class="sp-count">${'● '.repeat(k + 1)}${'○ '.repeat(panels.length - k - 1)}</div>` : '');
      const el = this.root.firstElementChild as HTMLElement;
      requestAnimationFrame(() => el.classList.add('in'));
      await new Promise<void>((r) => {
        const finish = () => {
          clearTimeout(t); clearTimeout(guard);
          this.turn = null; this.cancel = undefined; r();
        };
        const t = setTimeout(finish, lookTime(p) * 1000);
        const guard = setTimeout(() => { this.turn = finish; }, 250);
        this.cancel = finish;
      });
      if (generation !== this.generation) return;
    }
    this.root.classList.remove('on');
    this.root.innerHTML = '';
  }
}
