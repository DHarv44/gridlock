// The settle worker's entry point (server/settleSaves.ts), plain JavaScript like the room and save
// workers: registers the TypeScript loader, installs its universe, then settles deleted games' saves
// (unpacked and read here, never on the main thread). No database connections.
import { register } from 'tsx/esm/api';
import { workerData, parentPort } from 'node:worker_threads';

register();
const { installUniverse } = await import('../shared/packs/index.ts');
const { loadUniverse } = await import('../universes/index.ts');
installUniverse(await loadUniverse(workerData));
const { latestSave } = await import('./settleSaves.ts');
const { settleSave } = await import('./deleteGame.ts');

parentPort.on('message', ({ id, name, slots }) => {
  try {
    const out = settleSave(name, latestSave(slots));
    if ('error' in out) parentPort.postMessage({ id, error: out.error });
    else parentPort.postMessage({ id, settled: [...out] });
  } catch (err) {
    parentPort.postMessage({ id, failed: String(err) });
  }
});
