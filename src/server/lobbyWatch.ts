// Headless monitors (scripts/monitor.ts) watching a running room with the server's MONITOR_KEY: the
// lobby's one way in without a character. Watching never opens a room.
import { createHash, timingSafeEqual } from 'node:crypto';
import { type IntervalHistogram, monitorEventLoopDelay } from 'node:perf_hooks';
import type { WebSocket } from 'ws';
import type { Conn } from './room';
import type { RoomHost, Seat } from './roomHost';

/** Whether `key` is the server's MONITOR_KEY. Without one set, nobody can watch. */
function monitorKeyOk(key: unknown): boolean {
  const want = process.env.MONITOR_KEY;
  if (!want || typeof key !== 'string') return false;
  const hash = (s: string) => createHash('sha256').update(s).digest();
  return timingSafeEqual(hash(key), hash(want));
}

/** The main thread's longest event-loop stall over the last second or so (ms): it carries every
 *  socket, so a busy one holds back all the rooms' packets. Measured only while a monitor watches. */
let loop: IntervalHistogram | null = null;
let lastLag = 0;
function mainLag(): number {
  if (!loop) {
    loop = monitorEventLoopDelay({ resolution: 10 });
    loop.enable();
    setInterval(() => { lastLag = Math.round(loop!.max / 1e6); loop!.reset(); }, 1000).unref();
  }
  return lastLag;
}

/** A monitor into the running room it names: its seat there, or why not. */
export function watchRoom(key: unknown, room: unknown, rooms: ReadonlyMap<string, RoomHost>, conn: Conn, ws: WebSocket):
  { host: RoomHost; seat: Seat; code: string } | { reason: string } {
  if (!monitorKeyOk(key)) return { reason: 'Watching needs the server\'s monitor key.' };
  const code = String(room ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  const host = rooms.get(code);
  if (!host || ('failed' in host && host.failed)) return { reason: `No game running in ${code}.` };
  // Its beats are stamped as this thread sends them (where the time goes: protocol 'beat').
  const seat = host.watch({
    send: (data: string) => conn.send(data.startsWith('{"t":"beat"')
      ? `${data.slice(0, -1)},"mt":${Date.now()},"buf":${ws.bufferedAmount},"lag":${mainLag()}}` : data),
    close: conn.close,
  });
  return { host, seat, code };
}
