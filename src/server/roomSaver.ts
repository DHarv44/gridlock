// A room's save, made off the tick (docs/PERF-BASELINE.md, finding 1). Encoding a whole save at once
// (JSON.stringify of a few MB, then writeFileSync) stalled the tick it ran on for 25 to 200 ms, and
// a slow disk for a second. So a save is taken in two steps:
// - on one tick, what it holds is captured: its big lists (the census's residents and households,
//   the vehicle registry) copied as they are now, with what play changes inside them (a tenant's
//   rent owed, a resident's feelings and money spent, a car's dents), so the save is of one moment
//   (the rent paid out of a player's bank beside the rent owed); everything else encoded there and
//   then;
// - over the ticks after, those lists are encoded a few milliseconds at a time (`step`), then the
//   text is written to the room's storage (db/roomStorage.ts SaveSink) a piece at a time, the same
//   few milliseconds a tick, which compresses it as it comes and keeps it with what it settles
//   (`extras`, captured on the same tick). The whole save is never one text on any tick.
// The save comes in parts (db/types.ts SAVE_PARTS): the world, its people, its vehicles, each its own
// text, kept apart by the store and read back as one.
// A save made now (`now`: a room closing, a script) is handed over at once. The store keeps a room's
// saves in the order they're handed over, so one begun later always lands last.
import { randomUUID } from 'node:crypto';
import type { Census, Household, Resident } from './game/census';
import type { Registration } from './game/vehicleRegistry';
import type { RoomSave } from './persist';
import type { SavePart } from './db/types';
import type { SaveSink } from './db/roomStorage';

type Mark = (phase: string) => void;

/** Elements encoded per check of the clock; characters in a piece written at a go (a fraction of a
 *  millisecond to turn into bytes). */
const BATCH = 64, CHUNK = 1 << 16;

/** Copies of a resident and a household as they are now, with what play changes inside them
 *  copied too: a resident's feelings, money spent on them, who they've met, their history and job;
 *  a household's tenant (the rent owed), letting and sale. (Only those: a copy of everything in
 *  them costs the tick it's captured on a few milliseconds more.) */
const residentNow = (r: Resident): Resident => {
  const c = { ...r };
  if (r.feelings) c.feelings = { ...r.feelings };
  if (r.spent) c.spent = { ...r.spent };
  if (r.met) c.met = r.met.slice();
  if (r.history) c.history = r.history.slice();
  if (r.job) c.job = { ...r.job };
  return c;
};
const householdNow = (h: Household): Household => {
  const c = { ...h };
  if (h.tenant) c.tenant = { ...h.tenant };
  if (h.let) c.let = { ...h.let };
  if (h.sale) c.sale = { ...h.sale };
  return c;
};
/** A vehicle's record as it is now, its lists (parts, dents, parking spaces) copied too. */
const recordNow = (v: Registration): Registration => {
  const c = { ...v };
  if (v.parts) c.parts = v.parts.slice();
  if (v.dents) c.dents = v.dents.slice();
  if (v.parkingSpaces) c.parkingSpaces = v.parkingSpaces.slice();
  return c;
};

/** One part of the save (db/types.ts SAVE_PARTS): its text around its lists still to fill in,
 *  pieces[0], list 0, pieces[1], list 1, ...; its lists are the job's `from` to `from + n`. */
interface Doc { part: SavePart; pieces: string[]; from: number; n: number }

interface Job<T> {
  docs: Doc[];
  lists: unknown[][];
  out: string[][];
  /** Which list, and how far into it. */
  at: number; i: number;
  extras: T;
  /** Once it's all encoded: where it's being written, and the pieces still to write. */
  sink?: SaveSink<T>;
  pieces?: Generator<[SavePart, string]>;
}

export class RoomSaver<T> {
  private job: Job<T> | null = null;
  private writes = 0;
  /** When the last save was kept, and since when saves have been failing (0: they aren't). */
  lastSaved = Date.now();
  failingSince = 0;

  /** `open`: the store's next save, written into a piece at a time (db/roomStorage.ts SaveSink);
   *  `kept`: told once a save is kept, with what it settled. */
  constructor(private code: string, private open: () => SaveSink<T>, private kept: (extras: T) => void = () => {}) {}

  /** A save is being encoded or written. */
  get busy(): boolean { return !!this.job || this.writes > 0; }

  /** Starts a save of `save` (its big lists encoded over the next ticks). */
  begin(save: RoomSave, extras: T, mark?: Mark): void {
    this.job = this.capture(save, extras);
    mark?.('Save capture');
  }

  /** Encodes for up to `ms` milliseconds; once the save's all encoded, writes it to the store a piece
   *  at a time, the same few milliseconds a tick (never the whole save on one tick: joining it into
   *  one text there took 130 ms and more a tick on the test server), then ends it (not waiting for
   *  the store). */
  step(ms: number, mark?: Mark): void {
    const job = this.job;
    if (!job) return;
    const until = performance.now() + ms;
    while (job.at < job.lists.length && performance.now() < until) this.encode(job, BATCH);
    mark?.('Save encoding');
    if (job.at < job.lists.length) return;
    job.sink ??= this.open();
    job.pieces ??= this.pieces(job);
    while (performance.now() < until) {
      const next = job.pieces.next();
      if (next.done) {
        this.job = null;
        void this.finish(job, job.sink).catch((err) => console.warn(`[persist] could not save ${this.code}:`, err));
        break;
      }
      job.sink.write(next.value[0], next.value[1]);
    }
    mark?.('Save write');
  }

  /** Saves `save` now, on this tick: what a room does as it closes. A save under way is dropped.
   *  Resolves once it's kept; rejects if it couldn't be. */
  now(save: RoomSave, extras: T, mark?: Mark): Promise<void> {
    this.job?.sink?.abort();
    const job = this.capture(save, extras);
    this.job = null;
    while (job.at < job.lists.length) this.encode(job, Infinity);
    mark?.('Save encoding');
    const sink = this.open();
    for (const [part, piece] of this.pieces(job)) sink.write(part, piece);
    const done = this.finish(job, sink);
    mark?.('Save write');
    return done;
  }

  private async finish(job: Job<T>, sink: SaveSink<T>): Promise<void> {
    this.writes++;
    try {
      await sink.end(job.extras);
      this.lastSaved = Date.now();
      this.failingSince = 0;
      this.kept(job.extras);
    } catch (err) {
      this.failingSince ||= Date.now();
      throw err;
    } finally {
      this.writes--;
    }
  }

  /** The save in its parts, their big lists set aside (copied as they are now) and the rest encoded:
   *  the world (without its people and vehicles), the census (NPCs), the vehicle registry. */
  private capture(save: RoomSave, extras: T): Job<T> {
    const census: Census | undefined = save.census, docs: Doc[] = [], lists: unknown[][] = [];
    /** One part: encoded with holes where its lists go, then cut there, in the order they come. */
    const part = (name: SavePart, make: (aside: (list: unknown[]) => string) => unknown) => {
      const mine: unknown[][] = [], holes: string[] = [];
      const head = JSON.stringify(make((list) => { mine.push(list); holes.push('\u0001' + randomUUID()); return holes[holes.length - 1]; }));
      const at = holes.map((h, k) => ({ k, s: JSON.stringify(h), p: head.indexOf(JSON.stringify(h)) })).sort((a, b) => a.p - b.p);
      const pieces: string[] = [];
      let from = 0;
      for (const { s, p } of at) { pieces.push(head.slice(from, p)); from = p + s.length; }
      pieces.push(head.slice(from));
      docs.push({ part: name, pieces, from: lists.length, n: at.length });
      for (const { k } of at) lists.push(mine[k]);
    };
    part('world', () => ({ ...save, census: undefined, vehicles: undefined }));
    if (census) part('npcs', (aside) => ({ ...census, residents: aside(census.residents.map(residentNow)), households: aside(census.households.map(householdNow)) }));
    if (save.vehicles) part('vehicles', (aside) => aside(save.vehicles!.map(recordNow)));
    return { docs, lists, out: lists.map(() => []), at: 0, i: 0, extras };
  }

  /** Encodes up to `n` more elements. */
  private encode(job: Job<T>, n: number): void {
    const list = job.lists[job.at], out = job.out[job.at];
    const end = Math.min(list.length, job.i + n);
    for (; job.i < end; job.i++) out.push(JSON.stringify(list[job.i]) ?? 'null');
    if (job.i >= list.length) { job.at++; job.i = 0; }
  }

  /** Every part, a piece at a time, in order. */
  private *pieces(job: Job<T>): Generator<[SavePart, string]> {
    for (const d of job.docs) for (const piece of this.chunks(job, d)) yield [d.part, piece];
  }

  /** One part encoded, a piece of about CHUNK characters at a time. */
  private *chunks(job: Job<T>, d: Doc): Generator<string> {
    let s = d.pieces[0];
    for (let k = 0; k < d.n; k++) {
      s += '[';
      const out = job.out[d.from + k];
      for (let i = 0; i < out.length; i++) {
        s += i ? ',' + out[i] : out[i];
        if (s.length >= CHUNK) { yield s; s = ''; }
      }
      s += ']' + d.pieces[k + 1];
    }
    yield s;
  }
}
