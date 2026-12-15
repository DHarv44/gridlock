// The loading bar along the foot of the opening artwork (index.html .fr-load-bar): how far the
// title (main.ts, lobby.ts, front/backdrop.ts) or a game being joined (front/launch.ts) has come.
// It only moves forward, except when a new load starts over (loadStart).

let at = 0;

const show = (f: number) => document.getElementById('fr-opening')?.style.setProperty('--load', f.toFixed(3));

/** A milestone reached: the bar is at least this far (0..1). */
export function loadAt(f: number): void {
  if (f <= at) return;
  at = Math.min(1, f);
  show(at);
}

/** A step of work whose total isn't known: part of the way on toward `toward`. */
export function loadToward(toward: number, share = 0.04): void {
  if (toward > at) loadAt(at + (toward - at) * share);
}

/** A new load (joining a game) starts the bar over from `f`. */
export function loadStart(f = 0): void {
  at = f;
  show(f);
}
