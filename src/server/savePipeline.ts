import { Worker } from 'node:worker_threads';
import type { Compressed } from './db/saveBody';
import type { SavePart } from './db/types';
import type { Holding, Ownership } from './holdings';

type Result = Compressed & { holdings: Holding[]; ownership: Ownership[] };

// One encoder per running room, created on first use. The room posts small
// chunks, never a graph of thousands of live entities or one giant string.
export class SavePipeline {
  private worker?: Worker;
  private next = 0;
  private waiting = new Map<number, { resolve: (r: Result) => void; reject: (e: Error) => void }>();
  constructor(private universe: string) {}

  private start(): Worker {
    const worker = this.worker = new Worker(new URL('./saveWorker.mjs', import.meta.url), {
      workerData: this.universe, execArgv: [],
    });
    const fail = (err: Error) => {
      if (worker !== this.worker) return;
      this.worker = undefined;
      for (const pending of this.waiting.values()) pending.reject(err);
      this.waiting.clear();
    };
    worker.on('error', fail);
    worker.on('exit', code => fail(new Error('Save worker exited (' + code + ')')));
    worker.on('message', (r: Result & { id: number; error?: string }) => {
      const pending = this.waiting.get(r.id);
      this.waiting.delete(r.id);
      if (r.error) pending?.reject(new Error(r.error));
      else pending?.resolve(r);
    });
    return worker;
  }

  open() {
    const worker = this.worker ?? this.start(), id = ++this.next;
    return {
      write: (part: SavePart, piece: string) => worker.postMessage({ id, part, piece }),
      abort: () => worker.postMessage({ id, abort: true }),
      end: () => new Promise<Result>((resolve, reject) => {
        if (worker !== this.worker) { reject(new Error('Save worker stopped during encoding')); return; }
        this.waiting.set(id, { resolve, reject });
        try { worker.postMessage({ id }); }
        catch (err) { this.waiting.delete(id); reject(err); }
      }),
    };
  }
}
