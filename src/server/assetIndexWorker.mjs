import { parentPort } from 'node:worker_threads';
import { register } from 'tsx/esm/api';
register();
const { playlists } = await import('./radio.ts');
const { songs } = await import('./soundtrack.ts');

parentPort.on('message', ({ key, kind, source }) => {
  try {
    const result = kind === 'stations' ? playlists(source) : songs(source);
    parentPort.postMessage({ key, result });
  } catch (error) {
    parentPort.postMessage({ key, error: String(error) });
  }
});
