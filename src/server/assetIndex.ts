// A cold catalog lookup can take seconds. It must never run on the thread
// that receives controls and forwards room snapshots. Only metadata crosses
// the worker boundary. Concurrent menu and HUD requests share the same scan.
import { Worker } from 'node:worker_threads';
import type { Universe } from '../shared/packs';
import type { RadioListing } from '../shared/radioSchedule';
import type { SoundtrackListing } from '../shared/soundtrack';

type Results = { stations: RadioListing['stations']; songs: SoundtrackListing['songs'] };
type Pending = { result: Promise<unknown>; resolve(value: unknown): void; reject(error: Error): void };
const scans = new Map<string, Pending>();
let current: Worker | undefined;

function start(): Worker {
  const worker = current = new Worker(new URL('./assetIndexWorker.mjs', import.meta.url), { execArgv: [] });
  const fail = (error: Error) => {
    if (current !== worker) return;
    current = undefined;
    for (const job of scans.values()) job.reject(error);
    scans.clear();
  };
  worker.on('error', fail);
  worker.on('exit', code => fail(new Error('Catalog worker exited (' + code + ')')));
  worker.on('message', ({ key, result, error }) => {
    if (current !== worker) return;
    const job = scans.get(key);
    scans.delete(key);
    if (error) job?.reject(new Error(error));
    else job?.resolve(result);
    if (!scans.size) worker.unref();
  });
  return worker;
}

export function assetIndex<K extends keyof Results>(kind: K, u: Pick<Universe, 'id' | 'contentDir' | 'radio'>): Promise<Results[K]> {
  const key = kind + '/' + u.id;
  const pending = scans.get(key);
  if (pending) return pending.result as Promise<Results[K]>;
  const worker = current ?? start();
  let complete!: Pending['resolve'], fail!: Pending['reject'];
  const result = new Promise<unknown>((resolve, reject) => { complete = resolve; fail = reject; });
  scans.set(key, { result, resolve: complete, reject: fail });
  worker.ref();
  try { worker.postMessage({ key, kind, source: { contentDir: u.contentDir, radio: u.radio } }); }
  catch (err) {
    scans.delete(key);
    if (!scans.size) worker.unref();
    fail(err instanceof Error ? err : new Error(String(err)));
  }
  return result as Promise<Results[K]>;
}
