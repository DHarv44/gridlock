// A character checked out (server/checkOut.ts): the way out of the game waits until its card has
// been shown (hud/checkedOut.ts; front/launch.ts), and the front opens the character creator once
// it's back (lobby.ts), the card already deleted (net/connection.ts).
const NEXT = 'gridlock.createNext';
let held: Promise<void> | null = null;

/** Holds the way out until `p`, and has the front open the creator next. */
export function holdExit(p: Promise<void>): void {
  held = p;
  try { sessionStorage.setItem(NEXT, '1'); } catch { /* blocked: the front opens as usual */ }
}

/** Resolves once the way out may go ahead. */
export const exitHeld = (): Promise<void> => held ?? Promise.resolve();

/** Whether the front should open the creator now (once). */
export function createNext(): boolean {
  try {
    const on = sessionStorage.getItem(NEXT) !== null;
    sessionStorage.removeItem(NEXT);
    return on;
  } catch { return false; }
}
