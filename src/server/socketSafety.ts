// Transport failures belong to one connection, never the process or another room.
import type { WebSocket } from 'ws';
import type { Conn } from './room';

export const MAX_SOCKET_BUFFER = 2_000_000;

/** Snapshots have already advanced their delta baseline. Disconnect an overloaded client rather
 *  than silently dropping a snapshot, save, or other state change and continuing out of sync. */
export function socketConnection(ws: WebSocket): Conn {
  let stopped = false, failed = false;
  const fail = (error?: unknown) => {
    if (failed) return;
    stopped = failed = true;
    if (error) console.warn('[socket] closing failed connection:', error instanceof Error ? error.message : String(error));
    ws.terminate();
  };
  // Protocol errors (including maxPayload) happen before the lobby's message handler.
  ws.on('error', fail);
  ws.on('close', () => { stopped = true; });
  return {
    send(data: string): void {
      if (stopped || ws.readyState !== ws.OPEN) return;
      if (ws.bufferedAmount + Buffer.byteLength(data) >= MAX_SOCKET_BUFFER) { fail(); return; }
      try { ws.send(data, (error) => { if (error) fail(error); }); } catch (error) { fail(error); }
    },
    close(): void {
      stopped = true;
      try { ws.close(); } catch (error) { fail(error); }
    },
  };
}
