import type { ViewMode } from '../game/viewMode';

const views: ViewMode[] = ['top', 'first', 'chase'];
const windowSize = 256;

/** Frame intervals from the same timestamps as the FPS display. A switch belongs to
 * the interval following the first draw in the new view. Keep it out of steady p95. */
export class DrivingFrames {
  private samples: Record<ViewMode, number[]> = { top: [], first: [], chase: [] };
  private count = { top: 0, first: 0, chase: 0 };
  private last?: ViewMode;
  private from?: ViewMode;
  private at = 0;
  private switches = 0;
  private worst = 0;
  private latest = '';

  frame(now: number, view?: ViewMode): void {
    if (view && this.last) {
      const ms = now - this.at;
      if (this.from) {
        this.switches++;
        this.worst = Math.max(this.worst, ms);
        this.latest = `${this.from} → ${this.last} ${ms.toFixed(1)} ms`;
      } else {
        this.samples[this.last][this.count[this.last]++ % windowSize] = ms;
      }
    }
    this.from = view && this.last !== view ? this.last : undefined;
    this.last = view;
    this.at = now;
  }

  lines(): string[] {
    const times: string[] = [];
    for (const view of views) {
      const a = this.samples[view];
      if (!a.length) continue;
      const p95 = a.slice().sort((x, y) => x - y)[Math.ceil(a.length * 0.95) - 1];
      times.push(`${view} ${p95.toFixed(1)} ms (${a.length})`);
    }
    const lines = times.length ? ['Driving p95  ' + times.join(' · ')] : [];
    if (this.switches) lines.push(`Last switch  ${this.latest} · worst ${this.worst.toFixed(1)} ms in ${this.switches}`);
    return lines;
  }
}
