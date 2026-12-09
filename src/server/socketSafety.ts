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
  let workerWaitMs = 0, heartbeatMs: number | undefined, queuedBytes = 0, deflateSendMs = 0, plainSendMs = 0;
  ws.on('pong', data => {
    const stamp = Number(data.toString()), elapsed = performance.now() - stamp;
    if (stamp > 0 && elapsed >= 0 && elapsed < 60000) heartbeatMs = Math.round(elapsed);
  });
  ws.on('error', fail);
  ws.on('close', () => { stopped = true; });
  return {
    send(data: string, workerMs = 0): void {
      if (stopped || ws.readyState !== ws.OPEN) return;
      workerWaitMs = Math.max(workerWaitMs, Math.round(workerMs));
      queuedBytes = Math.max(queuedBytes, ws.bufferedAmount);
      if (data.startsWith('{"t":"perf","room":{')) {
        const report = JSON.parse(data);
        report.room.transport = { heartbeatMs, workerWaitMs, queuedBytes, deflateSendMs, plainSendMs };
        data = JSON.stringify(report);
        workerWaitMs = queuedBytes = deflateSendMs = plainSendMs = 0;
      }
      const bytes = Buffer.byteLength(data);
      if (ws.bufferedAmount + bytes >= MAX_SOCKET_BUFFER) { fail(); return; }
      // With context takeover ws ignores its threshold. Keep small replies
      // out of the deflate pool while preserving socket order and backpressure.
      const compressed = bytes >= 512 && ws.extensions?.includes('permessage-deflate');
      const start = performance.now();
      const sent = (error?: Error) => {
        if (error) { fail(error); return; }
        const ms = Math.round(performance.now() - start);
        if (compressed) deflateSendMs = Math.max(deflateSendMs, ms);
        else plainSendMs = Math.max(plainSendMs, ms);
      };
      try {
        if (bytes < 512 && ws.extensions?.includes('permessage-deflate')) ws.send(data, { compress: false }, sent);
        else ws.send(data, sent);
      } catch (error) { fail(error); }
    },
    close(): void {
      stopped = true;
      try { ws.close(); } catch (error) { fail(error); }
    },
  };
}
