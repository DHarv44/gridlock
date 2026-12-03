// Your level under your cash: the number, and a thin bar of how far you are to the next. XP you
// gain shows beside it for a moment ("+300 XP") and the bar fills; a new level is announced (the
// server says what it unlocks). The XP comes in the snapshot (YouState.xp; server game/xp.ts).
import { levelProgress } from '../../shared/levels';

export class LevelBadge {
  private root: HTMLElement;
  private num: HTMLElement;
  private fill: HTMLElement;
  private gain: HTMLElement;
  private xp = -1;
  private gainT = 0;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.className = 'hud-level';
    this.root.innerHTML = '<b></b><span class="hud-level-bar"><i></i></span><em></em>';
    this.num = this.root.querySelector('b')!;
    this.fill = this.root.querySelector('i')!;
    this.gain = this.root.querySelector('em')!;
    parent.appendChild(this.root);
  }

  /** `levelUp`: called with each new level reached (not on the first update). */
  update(xp: number, levelUp: (level: number) => void): void {
    if (xp === this.xp) return;
    const first = this.xp < 0, before = first ? 0 : levelProgress(this.xp).level;
    const { level, into, need } = levelProgress(xp);
    if (!first && xp > this.xp) {
      this.gain.textContent = `+${(xp - this.xp).toLocaleString('en-US')} XP`;
      this.gain.classList.remove('on');
      void this.gain.offsetWidth; // restart the fade
      this.gain.classList.add('on');
      clearTimeout(this.gainT);
      this.gainT = window.setTimeout(() => this.gain.classList.remove('on'), 2600);
      for (let lv = before + 1; lv <= level; lv++) levelUp(lv);
    }
    this.xp = xp;
    this.num.textContent = `LV ${level}`;
    this.fill.style.width = `${need ? Math.round((into / need) * 100) : 100}%`;
    this.root.title = need ? `${into.toLocaleString('en-US')} / ${need.toLocaleString('en-US')} XP to level ${level + 1}` : 'Top level';
  }
}
