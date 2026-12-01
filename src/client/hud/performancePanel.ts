import type { WebGLInfo } from 'three';
import { SNAP_EVERY, TICK_HZ, type RoomPerformance } from '../../shared/protocol';

const KEY = 'gridlock.performance';

export class PerformancePanel {
  private panel = document.createElement('pre');
  private start = 0;
  private lastFrame = 0;
  private frames = 0;
  private worst = 0;
  private peakHeap = 0;
  private snapshots = 0;
  private lastSnapshot = 0;
  private room?: RoomPerformance;
  private roomAt = 0;
  private recent: { at: number; frame: number; tick: number }[] = [];
  private worstTick = 0;

  constructor(parent: HTMLElement) {
    this.panel.className = 'performance-panel';
    this.panel.setAttribute('aria-label', 'Game performance');
    this.panel.hidden = true;
    try { this.panel.hidden = localStorage.getItem(KEY) !== 'on'; } catch { /* storage unavailable */ }
    parent.append(this.panel);
    this.reset();
    document.addEventListener('visibilitychange', this.reset);
  }

  get enabled(): boolean { return !this.panel.hidden; }

  toggle(): void {
    this.panel.hidden = this.enabled;
    try { localStorage.setItem(KEY, this.enabled ? 'on' : 'off'); } catch { /* storage unavailable */ }
    this.peakHeap = 0;
    this.reset();
  }

  private reset = (): void => {
    this.start = this.lastFrame = this.frames = this.worst = this.snapshots = this.lastSnapshot = 0;
    this.room = undefined;
    this.recent.length = this.worstTick = 0;
    this.panel.textContent = this.enabled ? 'Measuring performance…' : '';
  };

  snapshot(): void {
    if (!this.enabled || !this.start || document.hidden) return;
    this.snapshots++;
    this.lastSnapshot = performance.now();
  }

  server(sample: RoomPerformance): void {
    if (!this.enabled || document.hidden) return;
    this.room = sample;
    this.worstTick = Math.max(this.worstTick, sample.worstMs);
    this.roomAt = performance.now();
  }

  frame(now: number, info: WebGLInfo, ping: number): void {
    if (!this.enabled || document.hidden) return;
    if (!this.start) { this.start = this.lastFrame = now; return; }
    this.frames++;
    this.worst = Math.max(this.worst, now - this.lastFrame);
    this.lastFrame = now;
    const elapsed = now - this.start;
    if (elapsed < 1000) return;
    const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory;
    const heap = memory && Math.round(memory.usedJSHeapSize / 1048576);
    this.peakHeap = Math.max(this.peakHeap, heap ?? 0);
    const room = now - this.roomAt < 3000 ? this.room : undefined;
    while (this.recent.length && this.recent[0].at <= now - 60000) this.recent.shift();
    this.recent.push({ at: now, frame: this.worst, tick: this.worstTick });
    let worstFrame = 0, worstTick = 0;
    for (const sample of this.recent) {
      worstFrame = Math.max(worstFrame, sample.frame);
      worstTick = Math.max(worstTick, sample.tick);
    }
    const age = this.lastSnapshot ? Math.round(Math.max(0, now - this.lastSnapshot)) + ' ms ago' : 'waiting';
    const fps = this.frames * 1000 / elapsed;
    this.panel.textContent = [
      `${fps.toFixed(fps < 10 ? 1 : 0)} FPS · ${(elapsed / this.frames).toFixed(1)} ms/frame · 1m worst ${Math.round(worstFrame)} ms`,
      `Browser JS heap  ${heap === undefined ? 'unavailable' : heap + ' MiB · peak ' + this.peakHeap + ' MiB'}`,
      `Renderer  ${info.render.calls} draws · ${info.memory.geometries} geometries · ${info.memory.textures} textures`,
      `Network  ${Math.round(this.snapshots * 1000 / elapsed)}/${TICK_HZ / SNAP_EVERY} snapshots/s · last ${age} · ping ${ping ? Math.round(ping) + ' ms' : '…'}`,
      room ? `Room  ${room.tickHz}/${TICK_HZ} ticks/s · ${room.meanMs.toFixed(1)} ms/tick · 1m worst ${worstTick} ms` : 'Room  waiting for sample',
      ...(room ? [`Room JS heap  ${room.heapMiB} MiB · ${room.peds} people · ${room.vehicles} vehicles`] : []),
    ].join('\n');
    this.start = now;
    this.frames = this.worst = this.worstTick = this.snapshots = 0;
  }

  remove(): void {
    document.removeEventListener('visibilitychange', this.reset);
    this.panel.remove();
  }
}
