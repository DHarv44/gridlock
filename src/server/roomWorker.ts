// A room's own thread (started by workerRoom.ts): installs the room's universe first, then loads the
// game (whose modules read the packs as they load) and runs the room. Messages that arrive while
// it's loading wait in a queue. What the room keeps goes to the main thread, which holds the store:
// a save gzipped here first (async zlib, off the tick) and its bytes transferred, not copied.
import { parentPort, workerData } from 'node:worker_threads';
import { installUniverse, RULES } from '../shared/packs';
import { loadUniverse } from '../universes';
import type { FromWorker, ToWorker, WorkerRoomInit } from './workerRoom';
import type { RoomStorage } from './db/roomStorage';
import { compress } from './db/saveBody';

const init = workerData as WorkerRoomInit;
const port = parentPort!;
const post = (m: FromWorker, transfer?: ArrayBuffer[]) => port.postMessage(m, transfer);

const queue: ToWorker[] = [];
let handle: ((m: ToWorker) => void) | null = null;
/** Saves handed to the main thread, waiting for it to say they're kept. */
const waiting = new Map<number, { resolve(): void; reject(err: Error): void }>();
let nextRid = 1;
port.on('message', (m: ToWorker) => {
  if (m.t === 'stored') {
    const w = waiting.get(m.rid);
    waiting.delete(m.rid);
    if (m.error) w?.reject(new Error(m.error)); else w?.resolve();
    return;
  }
  if (handle) handle(m); else queue.push(m);
});

/** The last save handed over: each is compressed at once but handed over after the one before it, so
 *  the main thread keeps them in the order they were made (a newer one is never written over). */
let handed: Promise<void> = Promise.resolve();
const storage: RoomStorage = {
  saveWorld(json, extras) {
    const gz = compress(json);
    let release!: () => void;
    const before = handed;
    handed = new Promise<void>((done) => { release = done; });
    return before.then(() => gz).then((bytes) => {
      const rid = nextRid++;
      const kept = new Promise<void>((resolve, reject) => waiting.set(rid, { resolve, reject }));
      post({ t: 'store', rid, gz: bytes, extras }, [bytes.buffer as ArrayBuffer]);
      release();
      return kept;
    }, (err) => { release(); throw err; });
  },
  character: (write) => post({ t: 'keep', op: 'character', write }),
  fate: (id, fate) => post({ t: 'keep', op: 'fate', id, fate }),
  startedOver: (id, at) => post({ t: 'keep', op: 'startedOver', id, at }),
};

installUniverse(await loadUniverse(init.universe));
const { LocalRoom } = await import('./roomHost');
const host = new LocalRoom(init.code, RULES.citySeed, init.mode, init.month, init.days, init.requireSave,
  { saves: init.saves.map((s) => ({ slot: s.slot, body: { gz: new Uint8Array(s.gz) } })), startOvers: init.startOvers, storage });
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
  }
};
const run = (m: ToWorker) => {
  switch (m.t) {
    case 'watch': seats.set(m.cid, host.watch(connOf(m.cid))); break;
    case 'join': {
      const res = host.join(m.name, connOf(m.cid), m.char, m.pass);
      if ('error' in res) { post({ t: 'joined', cid: m.cid, error: res.error }); break; }
      seats.set(m.cid, res.seat);
      post({ t: 'joined', cid: m.cid });
      info();
      break;
    }
    case 'msg': { const s = seats.get(m.cid); if (s) host.onMessage(s, m.msg); break; }
    case 'leave': { const s = seats.get(m.cid); seats.delete(m.cid); if (s) host.leave(s); post({ t: 'left', cid: m.cid }); info(); break; }
    case 'close': host.close().then(() => post({ t: 'closed' }), (e) => {
      console.error(`[room ${init.code}] final save failed:`, e);
      post({ t: 'closeFailed', error: String(e) });
    }); break;
  }
};
// Release the lobby's startup slot even if the first join is invalid or has already disconnected.
post({ t: 'ready' });
for (const m of queue.splice(0)) handle(m);
