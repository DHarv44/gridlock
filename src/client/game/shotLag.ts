// Someone else's shot is drawn when the world is drawn at the moment they fired it. Everyone but you
// is drawn a little in the past (net/entities.ts: the interpolation delay), so a tracer drawn as soon
// as its snapshot lands would leave from where their gun isn't yet: still down at their side, or a
// stride behind a runner. Held till then, it leaves the barrel of the gun as it's drawn
// (game/fxRouter.ts drawShot).

/** Held longer than this (ms) it's drawn anyway: a stalled clock mustn't stack shots up. */
const MAX_HOLD = 600;

export class ShotLag {
  private q: { at: number; held: number; e: number[] }[] = [];

  /** A shot (FX.Shot) from a snapshot of the server's time `at` (ms). */
  hold(at: number, e: number[]): void {
    this.q.push({ at, held: performance.now(), e });
  }

  /** Draws the shots whose moment the world's drawn at by now (`renderTime`: net/entities.ts). */
  due(renderTime: number, draw: (e: number[]) => void): void {
    if (!this.q.length) return;
    const now = performance.now();
    let n = 0;
    for (const s of this.q) {
      if (s.at <= renderTime || now - s.held > MAX_HOLD) draw(s.e);
      else this.q[n++] = s;
    }
    this.q.length = n;
  }
}
