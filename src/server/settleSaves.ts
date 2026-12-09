// Settling a deleted game's save (server/deleteGame.ts) off the main thread: unpacking and reading a
// save is a few MB of gzip and JSON, tens of ms the lobby (every player's sockets) would otherwise
// stall for. One worker per universe, started on first use and kept (deletes are rare, but a worker
// starts slowly); it holds the process open only while it has work.
import { Worker } from 'node:worker_threads';
import type { Handover } from './handovers';
import { parseSave } from './persist';
import { copied, saveText } from './db/saveBody';
import type { SaveSlot, Settled } from './db/types';

/** The latest readable save: the current one, else the one before it (null: none readable). */
export function latestSave(slots: SaveSlot[]): Record<string, unknown> | null {
  for (const slot of ['current', 'previous'] as const) {
    const s = slots.find((x) => x.slot === slot);
    if (!s) continue;
    let data: unknown = null;
    try { data = parseSave(saveText(s.body)); } catch { data = null; } // (a damaged one: the slot before)
    if (data) return data as Record<string, unknown>;
  }
  return null;
}

type Reply = { id: number; error?: string; settled?: [string, Handover][]; failed?: string };

class Settler {
  private worker?: Worker;
  private next = 0;
  private waiting = new Map<number, { resolve: (s: Settled) => void; reject: (e: Error) => void }>();
  constructor(private universe: string) {}

  private start(): Worker {
    const worker = this.worker = new Worker(new URL('./settleWorker.mjs', import.meta.url), { workerData: this.universe, execArgv: [] });
    const fail = (err: Error) => {
      if (worker !== this.worker) return;
      this.worker = undefined;
      for (const w of this.waiting.values()) w.reject(err);
      this.waiting.clear();
    };
    worker.on('error', fail);
    worker.on('exit', (code) => fail(new Error(`Settle worker exited (${code})`)));
    worker.on('message', (r: Reply) => {
      const w = this.waiting.get(r.id);
      this.waiting.delete(r.id);
      if (!this.waiting.size) worker.unref();
      if (!w) return;
      if (r.failed) w.reject(new Error(r.failed));
      else w.resolve(r.settled ? new Map(r.settled) : { error: r.error ?? 'That game couldn\'t be settled.' });
    });
    return worker;
  }

  settle(name: string, slots: SaveSlot[]): Promise<Settled> {
    const worker = this.worker ?? this.start(), id = ++this.next;
    // The store's own buffers stay whole: the worker gets copies.
    const sent = slots.map((s) => ({ slot: s.slot, ...copied(s.body) }));
    return new Promise<Settled>((resolve, reject) => {
      this.waiting.set(id, { resolve, reject });
      worker.ref();
      try {
        worker.postMessage({ id, name, slots: sent.map((s) => ({ slot: s.slot, body: s.body })) }, sent.flatMap((s) => s.buffers));
      } catch (err) {
        this.waiting.delete(id);
        if (!this.waiting.size) worker.unref();
        reject(err as Error);
      }
    });
  }
}

const settlers = new Map<string, Settler>();

/** A deleted game's saves settled (deleteGame.ts settleSave) in the universe's worker. */
export function settleOffThread(universe: string, name: string, slots: SaveSlot[]): Promise<Settled> {
  let s = settlers.get(universe);
  if (!s) settlers.set(universe, s = new Settler(universe));
  return s.settle(name, slots);
}
