// Headless monitors watching a room (scripts/monitor.ts; the lobby lets one in with the server's
// MONITOR_KEY). They take no place in the world: they get what the room says about itself (its
// performance samples, with every player's connection report, and its roster) and a beat each time
// it sends its snapshots, so the monitor can time their delivery without a player's view.
import type { C2S, S2C } from '../shared/protocol';
import type { Conn, Watcher } from './room';

export class Watchers {
  private all = new Set<Watcher>();

  get size(): number { return this.all.size; }

  add(conn: Conn): Watcher {
    const w: Watcher = { watcher: true, conn };
    this.all.add(w);
    return w;
  }

  remove(w: Watcher): void { this.all.delete(w); }

  send(m: S2C): void {
    if (!this.all.size) return;
    const data = JSON.stringify(m);
    for (const w of this.all) w.conn.send(data);
  }

  /** A monitor's message: only pings (answered with the room's clock, as players' are). */
  message(w: Watcher, msg: C2S, st: number): void {
    if (msg.t === 'ping') w.conn.send(JSON.stringify({ t: 'pong', ts: msg.ts, st } satisfies S2C));
  }
}
