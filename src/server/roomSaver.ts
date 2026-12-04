// A room's save, made off the tick (docs/PERF-BASELINE.md, finding 1). Encoding a whole save at once
// (JSON.stringify of a few MB, then writeFileSync) stalled the tick it ran on for 25 to 200 ms, and
// a slow disk for a second. So a save is taken in two steps:
// - on one tick, what it holds is captured: the census's big lists copied one level deep (each
//   resident and household as it is now, so who lives where agrees with the homes written beside
//   them), everything else encoded there and then;
// - over the ticks after, those lists are encoded a few milliseconds at a time (`step`), and the
//   file is written without waiting on the disk, to a temp file renamed over the save when it's done.
// A save made now (`now`: a room closing, a script) is written at once; one begun later always wins
// over one begun earlier, whichever write finishes first (`gen`).
import { randomUUID } from 'node:crypto';
import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { unlink, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Census } from './game/census';
import { roomFile, type RoomSave } from './persist';

type Mark = (phase: string) => void;

/** Elements encoded per check of the clock. */
const BATCH = 64;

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
  /** The newest save on disk (or being renamed there). */
  private written = 0;

  constructor(private code: string) {}

  /** A save is being encoded or written. */
  get busy(): boolean { return !!this.job || this.writes > 0; }

  /** Starts a save of `save` (its census's residents and households encoded over the next ticks). */
  begin(save: RoomSave, mark?: Mark): void {
    this.job = this.capture(save);
    mark?.('Save capture');
  }

  /** Encodes for up to `ms` milliseconds; when the save's all encoded, writes it (not waiting on the
   *  disk). */
  step(ms: number, mark?: Mark): void {
    const job = this.job;
    if (!job) return;
    const until = performance.now() + ms;
    while (job.at < job.lists.length && performance.now() < until) this.encode(job, BATCH);
    mark?.('Save encoding');
    if (job.at < job.lists.length) return;
    this.job = null;
    void this.writeLater(job.gen, this.join(job));
    mark?.('Save write');
  }

  /** Saves `save` now, on this tick: what a room does as it closes. A save under way is dropped. */
  now(save: RoomSave, mark?: Mark): void {
    const job = this.capture(save);
    this.job = null;
    while (job.at < job.lists.length) this.encode(job, Infinity);
    mark?.('Save encoding');
    try {
      const f = roomFile(this.code), tmp = `${f}.${job.gen}.tmp`;
      mkdirSync(dirname(f), { recursive: true });
      writeFileSync(tmp, this.join(job));
      renameSync(tmp, f);
      this.written = job.gen;
    } catch (err) {
      console.warn(`[persist] could not save ${this.code}:`, err);
    }
    mark?.('Save write');
  }

  /** The save with its census's big lists set aside (copied one level deep) and the rest encoded. */
  private capture(save: RoomSave): Job {
    const census: Census | undefined = save.census;
    if (!census) return { pieces: [JSON.stringify(save)], lists: [], out: [], at: 0, i: 0, gen: ++this.gen };
    const lists = [census.residents.map((r) => ({ ...r })), census.households.map((h) => ({ ...h }))];
    const holes = lists.map(() => '\u0001' + randomUUID());
    const head = JSON.stringify({ ...save, census: { ...census, residents: holes[0], households: holes[1] } });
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

  private join(job: Job): string {
    let s = job.pieces[0];
    for (let k = 0; k < job.lists.length; k++) s += '[' + job.out[k].join(',') + ']' + job.pieces[k + 1];
    return s;
  }

  private async writeLater(gen: number, json: string): Promise<void> {
    const f = roomFile(this.code), tmp = `${f}.${gen}.tmp`;
    this.writes++;
    try {
      mkdirSync(dirname(f), { recursive: true });
      await writeFile(tmp, json);
      // A newer save got there first (one made now, as the room closed): this one's stale. (Checked
      // and renamed in one go, so a save made now can't land in between.)
      if (gen < this.written) await unlink(tmp);
      else { this.written = gen; renameSync(tmp, f); }
    } catch (err) {
      console.warn(`[persist] could not save ${this.code}:`, err);
    } finally {
      this.writes--;
    }
  }
}

