// The action button on foot, tapped or held (keyboard and controller alike). A tap acts as it's let go
// (talks, opens a door, gets you in); held about half a second it looks instead, showing the info
// card for whoever or whatever is ahead (game/inspect.ts) and never acting. Where a press does
// something held (getting a downed player up), or off foot, it acts on the press as before (input.ts).

/** Held this long (ms), the action looks instead of acting. */
export const HOLD_MS = 500;
/** The hold's cue at the crosshair shows once it's been held this long (ms), so a tap never flashes it. */
const CUE_MS = 120;

export type HoldEvent = 'action' | 'look' | 'lookEnd';

export class ActionHold {
  /** When the press waiting to be a tap or a hold began (ms), or -1. */
  private at = -1;
  private looking = false;

  /** A press: true if it waits to see whether it's a tap or a hold (`holds`), false to act on it now. */
  press(holds: boolean, now: number): boolean {
    if (!holds) return false;
    this.at = now;
    return true;
  }

  /** Each frame: `down` the button still held, `live` the game still takes it (no menu over it).
   *  What it comes to, if it's come to something this frame. */
  frame(down: boolean, live: boolean, now: number): HoldEvent | null {
    if (!live) return this.cancel();
    if (this.looking) {
      if (down) return null;
      this.looking = false;
      return 'lookEnd';
    }
    if (this.at < 0) return null;
    if (!down) { this.at = -1; return 'action'; }
    if (now - this.at < HOLD_MS) return null;
    this.at = -1;
    this.looking = true;
    return 'look';
  }

  /** Drops a press under way (a menu opened, the window lost the focus): neither a tap nor a hold. */
  cancel(): HoldEvent | null {
    this.at = -1;
    if (!this.looking) return null;
    this.looking = false;
    return 'lookEnd';
  }

  /** How far along the hold is (0..1) for the cue, or -1 for none. */
  cue(now: number): number {
    if (this.at < 0 || now - this.at < CUE_MS) return -1;
    return Math.min(1, (now - this.at - CUE_MS) / (HOLD_MS - CUE_MS));
  }
}
