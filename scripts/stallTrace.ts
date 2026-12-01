// Phase markers end an interval. Operation markers start an interval within that phase.
// Reuse the marker buffer on ordinary ticks. Copy it only when a tick misses its deadline.
interface Marker {
  at: number;
  cpu?: number;
  phase?: string;
  subject?: string | number;
  operation?: string;
}

export class StallTrace {
  private markers: Marker[] = [];
  private count = 0;
  private cpuClock: typeof process.threadCpuUsage | undefined = process.threadCpuUsage;

  constructor() {
    try { this.cpuClock?.(); } catch { this.cpuClock = undefined; }
  }

  private record(at: number, phase?: string, subject?: string | number, operation?: string): void {
    const m = this.markers[this.count] ??= { at };
    this.count++;
    const cpu = this.cpuClock?.();
    m.at = at;
    m.cpu = cpu && (cpu.user + cpu.system) / 1000;
    m.phase = phase;
    m.subject = subject;
    m.operation = operation;
  }

  begin(at: number): void { this.count = 0; this.record(at); }
  phase(name: string, at: number): void { this.record(at, name); }
  step = (subject: string | number, operation: string): void => { this.record(performance.now(), undefined, subject, operation); };

  finish(at: number): Marker[] {
    this.record(at, 'After final phase');
    return this.markers.slice(0, this.count).map(m => ({ ...m }));
  }
}

export function gcOverlap(start: number, ms: number, collections: readonly { startTime: number; duration: number }[]): number {
  let coveredTo = start, total = 0;
  for (const gc of collections) {
    if (gc.startTime >= start + ms) break;
    const end = Math.min(start + ms, gc.startTime + gc.duration);
    const overlap = end - Math.max(coveredTo, gc.startTime);
    if (overlap > 0) { total += overlap; coveredTo = end; }
  }
  return total;
}

const rounded = (ms: number) => Math.round(ms * 1000) / 1000;
export function breakdown(markers: readonly Marker[], collections: Parameters<typeof gcOverlap>[2]) {
  type Timing = { ms: number; cpuMs?: number; gcMs: number };
  type Operation = Timing & { subject?: string | number; operation: string };
  const phases: (Timing & { phase: string; operations?: Operation[] })[] = [];
  const timing = (start: Marker, end: Marker): Timing => ({
    ms: rounded(end.at - start.at),
    cpuMs: start.cpu === undefined || end.cpu === undefined ? undefined : rounded(end.cpu - start.cpu),
    gcMs: rounded(gcOverlap(start.at, end.at - start.at, collections)),
  });
  let first = 0;
  for (let i = 1; i < markers.length; i++) {
    const end = markers[i];
    if (!end.phase) continue;
    const operations: Operation[] = [];
    if (i > first + 1) {
      for (let j = first; j < i; j++) {
        const m = markers[j];
        operations.push({ subject: m.subject, operation: m.operation ?? 'Other', ...timing(m, markers[j + 1]) });
      }
    }
    phases.push({ phase: end.phase, ...timing(markers[first], end), operations: operations.length ? operations : undefined });
    first = i;
  }
  return { ...timing(markers[0], markers[markers.length - 1]), phases };
}
