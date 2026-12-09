// A world save's bytes: gzip at level 1 (a 5 MB save to about 0.9 MB in some 20 ms; docs/ACCOUNTS-DB.md
// "Performance"), made on Node's background threads (async zlib), never on a room's tick.
import { gunzipSync, gzip, gzipSync } from 'node:zlib';
import { promisify } from 'node:util';
import type { SaveBody } from './types';

const gzipAsync = promisify(gzip);
const LEVEL = 1;

/** The save's text, whichever way it's kept. */
export const saveText = (body: SaveBody): string => ('json' in body ? body.json : gunzipSync(body.gz).toString('utf8'));

/** The save compressed, off the calling thread. */
export async function compress(json: string): Promise<Uint8Array> {
  return new Uint8Array(await gzipAsync(json, { level: LEVEL }));
}

/** The save's gzip bytes (Postgres keeps only those); compressed here and now if it came as text. */
export const gzBytes = (body: SaveBody): Uint8Array => ('gz' in body ? body.gz : new Uint8Array(gzipSync(body.json, { level: LEVEL })));

/** The save's text size (what it is uncompressed), for the store's books. */
export const rawSize = (body: SaveBody): number => ('json' in body ? Buffer.byteLength(body.json) : 0);
