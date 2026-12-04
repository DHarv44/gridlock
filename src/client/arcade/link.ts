// Two players on one cabinet, each on their own machine, running the same game: every step of it
// takes both players' inputs, so both machines step it exactly alike. Your own go out (through the
// server, systems/arcade.ts) a character a step, LINK_DELAY steps ahead of when they're used, which
// is the time they have to reach the other machine; a step waits until the partner's input for it is
// in. If the partner leaves (or nothing's come from them for a while) their side plays itself.
import { LINK_DELAY, NO_INPUT, packInput, type PadIn, unpackInput } from '../../shared/arcade/types';
import { partnerInputs } from '../game/arcadeState';

const NONE = packInput(NO_INPUT);
/** How long the partner's inputs can stop before the game goes on without them (s). */
const LOST = 4;

export class Link {
  /** Your inputs, a character a step; the first LINK_DELAY are nothing pressed. */
  private mine = NONE.repeat(LINK_DELAY);
  private sent = LINK_DELAY;
  private stalled = 0;
  /** The partner's left: from the first step past their last input, their side plays itself. */
  partnerGone = false;

  constructor(private table: number, readonly side: number, private send: (n: number, s: string) => void) {}

  /** This machine's input, for the first step it hasn't one for, up to LINK_DELAY ahead of step `k`. */
  feed(k: number, p: PadIn): void { if (this.mine.length <= k + LINK_DELAY) this.mine += packInput(p); }

  /** Step `k`'s inputs, the first player's and the second's (null while the partner's isn't in). */
  take(k: number): { a: PadIn; b: PadIn } | null {
    if (this.mine.length <= k) return null;
    const r = partnerInputs(this.table);
    let theirs: PadIn;
    if (k < LINK_DELAY) theirs = NO_INPUT;
    else if (k < r.from + r.s.length) theirs = unpackInput(r.s[k - r.from]);
    else if (r.gone || this.partnerGone) { this.partnerGone = true; theirs = NO_INPUT; }
    else return null;
    const me = unpackInput(this.mine[k]);
    return this.side === 0 ? { a: me, b: theirs } : { a: theirs, b: me };
  }

  /** How long it's been held up waiting for the partner; past LOST, it goes on without them. */
  waited(dt: number, moved: boolean): void {
    this.stalled = moved ? 0 : this.stalled + dt;
    if (this.stalled > LOST) this.partnerGone = true;
  }

  /** Sends what's not been sent, a couple of steps at a time. */
  flush(force = false): void {
    if (this.mine.length - this.sent < (force ? 1 : 2)) return;
    this.send(this.sent, this.mine.slice(this.sent));
    this.sent = this.mine.length;
  }
}
