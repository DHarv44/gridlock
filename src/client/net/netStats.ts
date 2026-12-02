// How the connection is treating this player, gathered between pings and sent with each one
// (protocol NetReport), so the room's performance panel can show who's rubber-banding and why:
// their own car pulled back by the server, the browser going quiet on inputs, snapshots late.
import type { NetReport } from '../../shared/protocol';

/** A pull back (m) worth counting: below this it's smoothed away unseen. */
const SNAP_COUNTED = 0.5;

export class NetStats {
  private snap = 0;
  private snaps = 0;
  private stall = 0;
  private gap = 0;
  private lastInput = 0;
  private lastSnapshot = 0;

  /** An input sent. */
  input(now = performance.now()): void {
    if (this.lastInput) this.stall = Math.max(this.stall, now - this.lastInput);
    this.lastInput = now;
  }

  /** A snapshot arrived, pulling your car or ped `pulled` m from where it was predicted. */
  snapshot(pulled: number, now = performance.now()): void {
    if (this.lastSnapshot) this.gap = Math.max(this.gap, now - this.lastSnapshot);
    this.lastSnapshot = now;
    this.snap = Math.max(this.snap, pulled);
    if (pulled > SNAP_COUNTED) this.snaps++;
  }

  /** The report since the last one (and starts the next). A hidden tab sends no inputs on purpose:
   *  its silence isn't counted. */
  report(rtt: number, delay: number): NetReport {
    const r: NetReport = {
      rtt: Math.round(rtt), delay: Math.round(delay),
      snap: Math.round(this.snap * 100) / 100, snaps: this.snaps,
      stall: globalThis.document?.hidden ? 0 : Math.round(this.stall), gap: Math.round(this.gap),
    };
    this.snap = this.snaps = this.stall = this.gap = 0;
    return r;
  }
}
