// A world save's bytes: gzip at level 1 (a 5 MB save to about 0.9 MB in some 20 ms; docs/ACCOUNTS-DB.md
// "Performance"), made on Node's background threads (async zlib), never on a room's tick. A save comes
// in parts (types.ts SAVE_PARTS), each compressed and kept on its own, and read back as one.
import { gunzipSync, gzip, gzipSync } from 'node:zlib';
import { promisify } from 'node:util';
import { SAVE_PARTS, type SaveBody, type SavePart, type SaveTexts } from './types';

const gzipAsync = promisify(gzip);
const LEVEL = 1;
/** Where each part goes in the whole save (the world part is the rest). */
const KEY: Record<Exclude<SavePart, 'world'>, string> = { npcs: 'census', vehicles: 'vehicles' };

/** The whole save's text from its parts' (the world part never holds the others' keys). */
export function joinParts(t: SaveTexts): string {
  const more = SAVE_PARTS.filter((p) => p !== 'world' && t[p]).map((p) => `${JSON.stringify(KEY[p as keyof typeof KEY])}:${t[p]}`).join(',');
  if (!more) return t.world;
  const w = t.world.trimEnd();
  return w === '{}' ? `{${more}}` : `${w.slice(0, -1)},${more}}`;
}

const unzip = (gz: Uint8Array) => gunzipSync(gz).toString('utf8');

/** The save's text, whichever way it's kept. */
export function saveText(body: SaveBody): string {
  if ('json' in body) return body.json;
  if ('gz' in body) return unzip(body.gz);
  const p = body.parts;
  if (!p.world) throw new Error('a save without its world part');
  return joinParts({ world: unzip(p.world), ...(p.npcs ? { npcs: unzip(p.npcs) } : {}), ...(p.vehicles ? { vehicles: unzip(p.vehicles) } : {}) });
}

/** One text compressed, off the calling thread. */
export async function compress(json: string): Promise<Uint8Array> {
  return new Uint8Array(await gzipAsync(json, { level: LEVEL }));
}

/** Each part compressed, off the calling thread, with its text size. */
export async function compressParts(t: SaveTexts): Promise<{ parts: Partial<Record<SavePart, Uint8Array>>; raw: Partial<Record<SavePart, number>> }> {
  const parts: Partial<Record<SavePart, Uint8Array>> = {}, raw: Partial<Record<SavePart, number>> = {};
  await Promise.all(SAVE_PARTS.map(async (p) => {
    const text = t[p];
    if (text === undefined) return;
    parts[p] = await compress(text);
    raw[p] = Buffer.byteLength(text);
  }));
  return { parts, raw };
}

/** What a store keeps for a save: a row per part (`all`: one whole save, from before parts or in
 *  text), gzip bytes each, with the text's size where it's known. */
export function storedParts(body: SaveBody, raw: Partial<Record<SavePart, number>> = {}): { part: SavePart | 'all'; gz: Uint8Array; raw: number }[] {
  if ('json' in body) return [{ part: 'all', gz: new Uint8Array(gzipSync(body.json, { level: LEVEL })), raw: Buffer.byteLength(body.json) }];
  if ('gz' in body) return [{ part: 'all', gz: body.gz, raw: 0 }];
  return SAVE_PARTS.filter((p) => body.parts[p]).map((p) => ({ part: p, gz: body.parts[p]!, raw: raw[p] ?? 0 }));
}

/** A save read back from its rows (part `all`: a whole save). */
export function bodyOf(rows: { part: string; body: Uint8Array }[]): SaveBody | null {
  const all = rows.find((r) => r.part === 'all');
  if (all) return { gz: all.body };
  const parts: Partial<Record<SavePart, Uint8Array>> = {};
  for (const r of rows) if ((SAVE_PARTS as readonly string[]).includes(r.part)) parts[r.part as SavePart] = r.body;
  return parts.world ? { parts } : null;
}

/** The save's buffers (for a transfer to a thread), copied so the store's own stay whole. */
export function copied(body: SaveBody): { body: SaveBody; buffers: ArrayBuffer[] } {
  if ('json' in body) return { body, buffers: [] };
  if ('gz' in body) { const gz = new Uint8Array(body.gz); return { body: { gz }, buffers: [gz.buffer] }; }
  const parts: Partial<Record<SavePart, Uint8Array>> = {};
  for (const p of SAVE_PARTS) if (body.parts[p]) parts[p] = new Uint8Array(body.parts[p]!);
  return { body: { parts }, buffers: Object.values(parts).map((u) => u!.buffer as ArrayBuffer) };
}
