// A room's own thread (started by workerRoom.ts): installs the room's universe first, then loads the
// game (whose modules read the packs as they load) and runs the room. Messages that arrive while
// it's loading wait in a queue.
import { parentPort, workerData } from 'node:worker_threads';
import { installUniverse, RULES } from '../shared/packs';
import { loadUniverse } from '../universes';
import type { FromWorker, ToWorker, WorkerRoomInit } from './workerRoom';

const init = workerData as WorkerRoomInit;
const port = parentPort!;
const post = (m: FromWorker) => port.postMessage(m);

const queue: ToWorker[] = [];
let handle: ((m: ToWorker) => void) | null = null;
port.on('message', (m: ToWorker) => (handle ? handle(m) : queue.push(m)));

installUniverse(await loadUniverse(init.universe));
const { LocalRoom } = await import('./roomHost');
const host = new LocalRoom(init.code, RULES.citySeed, init.mode, init.month, init.days, init.requireSave);
const seats = new Map<number, unknown>();

const info = () => post({ t: 'info', size: host.size, names: host.names(), tickMs: host.tickMs, emptySince: host.emptySince, cheated: host.cheated });
setInterval(info, 1000).unref();

/** A socket on the main thread, as the room sees it. */
const connOf = (cid: number) => ({ send: (data: string) => post({ t: 'send', cid, data }), close: () => post({ t: 'drop', cid }) });

// One message that throws is logged and the room carries on (a thread that died would drop everyone
// in it). A join that threw is answered, so the player is told; a failed save keeps the room alive for retry.
handle = (m) => {
  try { run(m); } catch (e) {
    console.error(`[room ${init.code}] ${m.t}${m.t === 'msg' ? ` ${String(m.msg?.t).slice(0, 24)}` : ''} failed:`, e);
    if (m.t === 'join') post({ t: 'joined', cid: m.cid, error: 'The game could not seat you. Please try joining again.' });
    if (m.t === 'close') post({ t: 'closeFailed', error: String(e) });
  }
};
const run = (m: ToWorker) => {
  switch (m.t) {
    case 'watch': seats.set(m.cid, host.watch(connOf(m.cid))); break;
    case 'join': {
      const res = host.join(m.name, connOf(m.cid), m.char);
      if ('error' in res) { post({ t: 'joined', cid: m.cid, error: res.error }); break; }
      seats.set(m.cid, res.seat);
      post({ t: 'joined', cid: m.cid });
      info();
      break;
    }
    case 'msg': { const s = seats.get(m.cid); if (s) host.onMessage(s, m.msg); break; }
    case 'leave': { const s = seats.get(m.cid); seats.delete(m.cid); if (s) host.leave(s); info(); break; }
    case 'close': host.close(); post({ t: 'closed' }); break;
  }
};
// Release the lobby's startup slot even if the first join is invalid or has already disconnected.
post({ t: 'ready' });
for (const m of queue.splice(0)) handle(m);
