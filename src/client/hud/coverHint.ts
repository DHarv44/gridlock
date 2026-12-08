// The cue describes intent only; actual world obstruction always decides protection and firing.
import { COVER, type CoverState } from '../../shared/sim/coverIntent';
export const coverLabel = (s: CoverState): string => s === COVER.tucked ? 'SHELTERING · Aim to peek'
  : s === COVER.blocked ? 'AIM BLOCKED · Move to an edge or stand'
  : s === COVER.peeking ? 'PEEKING · Release Aim to shelter' : '';
export class CoverHint {
  private el = document.createElement('div');
  constructor(root: HTMLElement) { this.el.className = 'cover-hint'; root.append(this.el); }
  update(state: CoverState, show: boolean): void {
    const label = show ? coverLabel(state) : '';
    if (this.el.textContent !== label) this.el.textContent = label;
    this.el.hidden = !label;
  }
}
