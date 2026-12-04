// Several players on one cabinet, each on their own machine, running the same game: every step of it
// takes every seat's input, so every machine steps it exactly alike. Your own go out (through the
// server, systems/arcade.ts) a character a step, LINK_DELAY steps ahead of when they're used, which is
// the time they have to reach the others; a step waits until every other seat's input for it is in.
// A seat whose player leaves (or that's sent nothing for a while) plays itself from then on.
import { LINK_DELAY, NO_INPUT, packInput, type PadIn, unpackInput } from '../../shared/arcade/types';
import { seatInputs } from '../game/arcadeState';

const NONE = packInput(NO_INPUT);
/** How long a seat's inputs can stop before the game goes on without it (s). */
const LOST = 4;

export class Link {
  /** Your inputs, a character a step; the first LINK_DELAY are nothing pressed. */
  private mine = NONE.repeat(LINK_DELAY);
  private sent = LINK_DELAY;
  private stalled = 0;
  /** Seats given up on (left, or silent too long): they play themselves. */
  readonly gone = new Set<number>();
  /** Seats that went at the step last taken, for the game's `leave`. */
  justGone: number[] = [];
  private giveUp = false;

  constructor(private table: number, readonly seat: number, readonly seats: number, private send: (n: number, s: string) => void) {}

  /** This machine's input, for the first step it hasn't one for, up to LINK_DELAY ahead of step `k`. */
  feed(k: number, p: PadIn): void { if (this.mine.length <= k + LINK_DELAY) this.mine += packInput(p); }

  /** Step `k`'s inputs, a seat each (null while any other seat's isn't in yet). */
  take(k: number): PadIn[] | null {
    if (this.mine.length <= k) return null;
    const out: PadIn[] = [], newly: number[] = [];
    for (let i = 0; i < this.seats; i++) {
      if (i === this.seat) { out.push(unpackInput(this.mine[k])); continue; }
      const r = seatInputs(this.table, i);
      if (k < LINK_DELAY || this.gone.has(i)) out.push(NO_INPUT);
      else if (k < r.from + r.s.length) out.push(unpackInput(r.s[k - r.from]));
      else if (r.gone || this.giveUp) { newly.push(i); out.push(NO_INPUT); }
      else return null;
    }
    for (const i of newly) this.gone.add(i);
    this.justGone = newly;
    this.giveUp = false;
    return out;
  }

  /** How long it's been held up waiting; past LOST, the seats still missing are given up on. */
  waited(dt: number, moved: boolean): void {
    this.stalled = moved ? 0 : this.stalled + dt;
    if (this.stalled > LOST) this.giveUp = true;
  }

  /** Sends what's not been sent, a couple of steps at a time. */
  flush(force = false): void {
    if (this.mine.length - this.sent < (force ? 1 : 2)) return;
    this.send(this.sent, this.mine.slice(this.sent));
    this.sent = this.mine.length;
  }
}
