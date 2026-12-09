// A room's save, made off the tick (docs/PERF-BASELINE.md, finding 1). Encoding a whole save at once
// (JSON.stringify of a few MB, then writeFileSync) stalled the tick it ran on for 25 to 200 ms, and
// a slow disk for a second. So a save is taken in two steps:
// - on one tick, what it holds is captured: its big lists (the census's residents and households,
//   the vehicle registry) copied as they are now, with what play changes inside them (a tenant's
//   rent owed, a resident's feelings and money spent, a car's dents), so the save is of one moment
//   (the rent paid out of a player's bank beside the rent owed); everything else encoded there and
//   then;
// - over the ticks after, those lists are encoded a few milliseconds at a time (`step`), and the
//   text is handed to the room's storage (db/roomStorage.ts), which compresses it off the tick and
//   keeps it with what it settles (`extras`, captured on the same tick).
// A save made now (`now`: a room closing, a script) is handed over at once. The store keeps a room's
// saves in the order they're handed over, so one begun later always lands last.
import { randomUUID } from 'node:crypto';
import type { Census, Household, Resident } from './game/census';
import type { Registration } from './game/vehicleRegistry';
import type { RoomSave } from './persist';

type Mark = (phase: string) => void;

/** Elements encoded per check of the clock; characters joined into a piece at a go. */
const BATCH = 64, CHUNK = 1 << 18;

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

interface Job<T> {
  /** The encoded save around the lists still to fill in: pieces[0], list 0, pieces[1], list 1, ... */
  pieces: string[];
  lists: unknown[][];
  out: string[][];
  /** Which list, and how far into it. */
  at: number; i: number;
  extras: T;
}

export class RoomSaver<T> {
  private job: Job<T> | null = null;
  private writes = 0;
  /** When the last save was kept, and since when saves have been failing (0: they aren't). */
  lastSaved = Date.now();
  failingSince = 0;

  /** `write`: hands the save's text and what it settles to the store, resolving once it's kept. */
  constructor(private code: string, private write: (json: string, extras: T) => Promise<void>) {}

  /** A save is being encoded or written. */
  get busy(): boolean { return !!this.job || this.writes > 0; }

  /** Starts a save of `save` (its big lists encoded over the next ticks). */
  begin(save: RoomSave, extras: T, mark?: Mark): void {
    this.job = this.capture(save, extras);
    mark?.('Save capture');
  }

  /** Encodes for up to `ms` milliseconds; when the save's all encoded, hands it over (not waiting for
   *  the store). */
  step(ms: number, mark?: Mark): void {
    const job = this.job;
    if (!job) return;
    const until = performance.now() + ms;
    while (job.at < job.lists.length && performance.now() < until) this.encode(job, BATCH);
    mark?.('Save encoding');
    if (job.at < job.lists.length) return;
    this.job = null;
    void this.hand(job).catch((err) => console.warn(`[persist] could not save ${this.code}:`, err));
    mark?.('Save write');
  }

  /** Saves `save` now, on this tick: what a room does as it closes. A save under way is dropped.
   *  Resolves once it's kept; rejects if it couldn't be. */
  now(save: RoomSave, extras: T, mark?: Mark): Promise<void> {
    const job = this.capture(save, extras);
    this.job = null;
    while (job.at < job.lists.length) this.encode(job, Infinity);
    mark?.('Save encoding');
    const done = this.hand(job);
    mark?.('Save write');
    return done;
  }

  private async hand(job: Job<T>): Promise<void> {
    this.writes++;
    try {
      await this.write([...this.chunks(job)].join(''), job.extras);
      this.lastSaved = Date.now();
      this.failingSince = 0;
    } catch (err) {
      this.failingSince ||= Date.now();
      throw err;
    } finally {
      this.writes--;
    }
  }

  /** The save with its big lists set aside (copied as they are now) and the rest encoded. */
  private capture(save: RoomSave, extras: T): Job<T> {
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
    return { pieces, lists: at.map(({ k }) => lists[k]), out: lists.map(() => []), at: 0, i: 0, extras };
  }

  /** Encodes up to `n` more elements. */
  private encode(job: Job<T>, n: number): void {
    const list = job.lists[job.at], out = job.out[job.at];
    const end = Math.min(list.length, job.i + n);
    for (; job.i < end; job.i++) out.push(JSON.stringify(list[job.i]) ?? 'null');
    if (job.i >= list.length) { job.at++; job.i = 0; }
  }

  /** The encoded save, a piece of about CHUNK characters at a time. */
  private *chunks(job: Job<T>): Generator<string> {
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
}
