// A world save's bytes: gzip at level 1 (a 5 MB save to about 0.9 MB in some 20 ms; docs/ACCOUNTS-DB.md
// "Performance"), made on Node's background threads (async zlib), never on a room's tick: a room's
// save is streamed into it a piece at a time (gzipStream). A save comes in parts (types.ts
// SAVE_PARTS), each compressed and kept on its own, and read back as one.
import { createGzip, type Gzip, gunzipSync, gzip, gzipSync } from 'node:zlib';
import { promisify } from 'node:util';
import { SAVE_PARTS, type SaveBody, type SavePart, type SaveTexts } from './types';

const gzipAsync = promisify(gzip);
const LEVEL = 1;
/** Where each part goes in the whole save (the world part is the rest). */
const KEY: Record<Exclude<SavePart, 'world'>, string> = { npcs: 'census', vehicles: 'vehicles' };

/** The whole save's text from its parts' (the world part never holds the others' keys). */
export function joinParts(t: SaveTexts): string {
  let more = '';
  for (const part of SAVE_PARTS) {
    if (part === 'world' || !t[part]) continue;
    if (more) more += ',';
    more += `${JSON.stringify(KEY[part])}:${t[part]}`;
  }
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

/** A save's parts compressed, with their texts' sizes. */
export interface Compressed { parts: Partial<Record<SavePart, Uint8Array>>; raw: Partial<Record<SavePart, number>> }

/** Each part compressed, off the calling thread, with its text size. */
export async function compressParts(t: SaveTexts): Promise<Compressed> {
  const parts: Partial<Record<SavePart, Uint8Array>> = {}, raw: Partial<Record<SavePart, number>> = {};
  await Promise.all(SAVE_PARTS.map(async (p) => {
    const text = t[p];
    if (text === undefined) return;
    parts[p] = await compress(text);
    raw[p] = Buffer.byteLength(text);
  }));
  return { parts, raw };
}

/** A save's parts gzipped as they're written, a piece at a time (a room's thread: roomWorker.ts).
 *  Each piece is turned into bytes as it comes and compressed on Node's background threads, so the
 *  whole save is never one string or one buffer on the room's thread: building it at once took a
 *  tick of 130 ms and more on the test server. */
export function gzipStream(): { write(part: SavePart, piece: string): void; end(): Promise<Compressed>; abort(): void } {
  const open = new Map<SavePart, { z: Gzip; out: Buffer[]; raw: number; done: Promise<void> }>();
  const of = (part: SavePart) => {
    let s = open.get(part);
    if (!s) {
      const z = createGzip({ level: LEVEL }), out: Buffer[] = [];
      z.on('data', (b: Buffer) => out.push(b));
      const done = new Promise<void>((resolve, reject) => { z.once('end', resolve); z.once('error', reject); });
      open.set(part, s = { z, out, raw: 0, done });
    }
    return s;
  };
  return {
    write(part, piece) {
      const s = of(part), b = Buffer.from(piece, 'utf8');
      s.raw += b.length;
      s.z.write(b);
    },
    async end() {
      for (const s of open.values()) s.z.end();
      await Promise.all([...open.values()].map((s) => s.done));
      const out: Compressed = { parts: {}, raw: {} };
      // (Copied into buffers of their own: they're transferred to the main thread, and a small one
      // could sit in Node's shared pool.)
      for (const [p, s] of open) { out.parts[p] = new Uint8Array(Buffer.concat(s.out)); out.raw[p] = s.raw; }
      return out;
    },
    abort() { for (const s of open.values()) s.z.destroy(); },
  };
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
