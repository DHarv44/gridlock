// A room's save, made off the tick (docs/PERF-BASELINE.md, finding 1). Encoding a whole save at once
// (JSON.stringify of a few MB, then writeFileSync) stalled the tick it ran on for 25 to 200 ms, and
// a slow disk for a second. So a save is taken in two steps:
// - on one tick, what it holds is captured: its big lists (the census's residents and households,
//   the vehicle registry) copied as they are now, with what play changes inside them (a tenant's
//   rent owed, a resident's feelings and money spent, a car's dents), so the save is of one moment
//   (the rent paid out of a player's bank beside the rent owed); everything else encoded there and
//   then;
// - over the ticks after, those lists are encoded a few milliseconds at a time (`step`), and the
//   file is written a piece at a time between ticks, to a temp file put in place when it's done
//   (persist.ts commitSave: the save it replaces kept as the last good one, `.bak`).
// A save made now (`now`: a room closing, a script) is written at once; one begun later always wins
// over one begun earlier, whichever write finishes first (`gen`).
import { randomUUID } from 'node:crypto';
import { mkdirSync, rmSync } from 'node:fs';
import { type FileHandle, open, rm, unlink } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Census, Household, Resident } from './game/census';
import type { Registration } from './game/vehicleRegistry';
import { commitSave, roomFile, type RoomSave, syncDirectory, writeDurably } from './persist';

type Mark = (phase: string) => void;

/** Elements encoded per check of the clock; characters written to the file at a go. */
const BATCH = 64, CHUNK = 1 << 18;

/** A save's temp file beside `f`, its own (two rooms of one code, two servers on one folder, never
 *  share one). */
const tempFor = (f: string) => `${f}.${process.pid}.${randomUUID().slice(0, 8)}.tmp`;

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

interface Job {
  /** The encoded save around the lists still to fill in: pieces[0], list 0, pieces[1], list 1, ... */
  pieces: string[];
  lists: unknown[][];
  out: string[][];
  /** Which list, and how far into it. */
  at: number; i: number;
  gen: number;
}

export class RoomSaver {
  private job: Job | null = null;
  private writes = 0;
  private gen = 0;
  /** Earlier background writes must never displace a final save, even if its disk flush fails. */
  private written = 0;

  constructor(private code: string) {}

  /** A save is being encoded or written. */
  get busy(): boolean { return !!this.job || this.writes > 0; }

  /** Starts a save of `save` (its big lists encoded over the next ticks). */
  begin(save: RoomSave, mark?: Mark): void {
    this.job = this.capture(save);
    mark?.('Save capture');
  }

  /** Encodes for up to `ms` milliseconds; when the save's all encoded, writes it (a piece at a time,
   *  not waiting on the disk). */
  step(ms: number, mark?: Mark): void {
    const job = this.job;
    if (!job) return;
    const until = performance.now() + ms;
    while (job.at < job.lists.length && performance.now() < until) this.encode(job, BATCH);
    mark?.('Save encoding');
    if (job.at < job.lists.length) return;
    this.job = null;
    void this.writeLater(job);
    mark?.('Save write');
  }

  /** Saves `save` now, on this tick: what a room does as it closes. A save under way is dropped. */
  now(save: RoomSave, mark?: Mark): void {
    const job = this.capture(save);
    this.job = null;
    this.written = job.gen;
    while (job.at < job.lists.length) this.encode(job, Infinity);
    mark?.('Save encoding');
    const f = roomFile(this.code), tmp = tempFor(f);
    try {
      mkdirSync(dirname(f), { recursive: true });
      writeDurably(tmp, [...this.chunks(job)].join(''));
      commitSave(f, tmp);
      syncDirectory(dirname(f));
    } catch (err) {
      rmSync(tmp, { force: true });
      throw err;
    }
    mark?.('Save write');
  }

  /** The save with its big lists set aside (copied as they are now) and the rest encoded. */
  private capture(save: RoomSave): Job {
    const census: Census | undefined = save.census, lists: unknown[][] = [], holes: string[] = [];
    const aside = (list: unknown[]) => { lists.push(list); holes.push('\u0001' + randomUUID()); return holes[holes.length - 1]; };
    const head = JSON.stringify({
      ...save,
      ...(save.vehicles ? { vehicles: aside(save.vehicles.map(recordNow)) } : {}),
      ...(census ? { census: { ...census, residents: aside(census.residents.map(residentNow)), households: aside(census.households.map(householdNow)) } } : {}),
    });
    // Cut where each list goes, in the order they come in the text.
    const at = holes.map((h, k) => ({ k, s: JSON.stringify(h), p: head.indexOf(JSON.stringify(h)) })).sort((a, b) => a.p - b.p);
    const pieces: string[] = [];
    let from = 0;
    for (const { s, p } of at) { pieces.push(head.slice(from, p)); from = p + s.length; }
    pieces.push(head.slice(from));
    return { pieces, lists: at.map(({ k }) => lists[k]), out: lists.map(() => []), at: 0, i: 0, gen: ++this.gen };
  }

  /** Encodes up to `n` more elements. */
  private encode(job: Job, n: number): void {
    const list = job.lists[job.at], out = job.out[job.at];
    const end = Math.min(list.length, job.i + n);
    for (; job.i < end; job.i++) out.push(JSON.stringify(list[job.i]) ?? 'null');
    if (job.i >= list.length) { job.at++; job.i = 0; }
  }

  /** The encoded save, a piece of about CHUNK characters at a time. */
  private *chunks(job: Job): Generator<string> {
    let s = job.pieces[0];
    for (let k = 0; k < job.lists.length; k++) {
      s += '[';
      const out = job.out[k];
      for (let i = 0; i < out.length; i++) {
        s += i ? ',' + out[i] : out[i];
        if (s.length >= CHUNK) { yield s; s = ''; }
      }
      s += ']' + job.pieces[k + 1];
    }
    yield s;
  }

  /** Writes the encoded save to a temp file a piece at a time (the ticks run in between), then
   *  renames it over the save. */
  private async writeLater(job: Job): Promise<void> {
    const f = roomFile(this.code), tmp = tempFor(f);
    this.writes++;
    let fh: FileHandle | undefined;
    try {
      mkdirSync(dirname(f), { recursive: true });
      fh = await open(tmp, 'w');
      for (const piece of this.chunks(job)) await fh.writeFile(piece);
      await fh.sync(); // on the disk itself before it's renamed over the save (persist.ts writeDurably)
      await fh.close();
      fh = undefined;
      // A newer save got there first (one made now, as the room closed): this one's stale. (Checked
      // and put in place in one go, so a save made now can't land in between.)
      if (job.gen < this.written) await unlink(tmp);
      else {
        commitSave(f, tmp);
        this.written = job.gen;
        if (process.platform !== 'win32') {
          const dir = await open(dirname(f), 'r');
          try { await dir.sync(); } finally { await dir.close(); }
        }
      }
    } catch (err) {
      await fh?.close().catch(() => {});
      await rm(tmp, { force: true }).catch(() => {});
      console.warn(`[persist] could not save ${this.code}:`, err);
    } finally {
      this.writes--;
    }
  }
}
