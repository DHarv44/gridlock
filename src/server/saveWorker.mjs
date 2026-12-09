// A separate isolate keeps save compression out of the shared async zlib
// pool used by player sockets. No database credentials or connections needed.
import { register } from 'tsx/esm/api';
import { workerData, parentPort } from 'node:worker_threads';
import { gzipSync } from 'node:zlib';

register();
const { installUniverse } = await import('../shared/packs/index.ts');
const { loadUniverse } = await import('../universes/index.ts');
installUniverse(await loadUniverse(workerData));
const { holdingsOf } = await import('./holdings.ts');
const jobs = new Map();
parentPort.on('message', ({ id, part, piece, abort }) => {
  if (abort) { jobs.delete(id); return; }
  if (part) {
    if (!jobs.has(id)) jobs.set(id, {});
    const job = jobs.get(id);
    (job[part] ??= []).push(piece);
    return;
  }
  const job = jobs.get(id);
  jobs.delete(id);
  try {
    const parts = {}, raw = {}, save = {};
    if (!job?.world) throw new Error('Missing world data');
    for (const [key, chunks] of Object.entries(job)) {
      const text = chunks.join('');
      const json = JSON.parse(text);
      if (key === 'world') Object.assign(save, json);
      else save[key === 'npcs' ? 'census' : key] = json;
      raw[key] = Buffer.byteLength(text);
      parts[key] = new Uint8Array(gzipSync(text, { level: 1 }));
    }
    const ownership = [];
    const holdings = holdingsOf(save, ownership);
    parentPort.postMessage({ id, parts, raw, holdings, ownership }, Object.values(parts).map(p => p.buffer));
  } catch (err) {
    parentPort.postMessage({ id, error: String(err) });
  }
});
