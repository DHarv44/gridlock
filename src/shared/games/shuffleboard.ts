// Table shuffleboard, the bar game: a twelve-foot board of waxed hardwood, gutters down both sides
// and a pit at the far end, steel weights slid from your end to the other. The playing field, in
// meters: x down the board from the end you throw from (0) to the far end (L), y across it (0 the
// middle). The scoring lines at the far end: a weight entirely past the foul line scores 1, past
// the 2-line 2, past the 3-line 3, and hanging over the end 4; a weight that ends short of the foul
// line is dead and taken off; over the end or into a gutter it's gone. The weights slide straight,
// slowing on the wax, and knock each other on (equal weights, a little bounce lost). Shared by the
// server (which plays each slide out) and every screen at the table (which replays it): arithmetic
// and Math.sqrt only, so the replay matches the server to the bit.

export const L = 3.5, W = 0.5;
/** A weight's radius (a standard 2 5/16 inch weight). */
export const R = 0.0294;
/** The lines, measured down the board. */
export const FOUL = L - 1.2, TWO = L - 0.45, THREE = L - 0.15;
/** Where a weight sits waiting at your end, how far across you can let it go, and the furthest down
 *  the board your hand carries it: the release line at your end (it leaves your hand there). */
export const START_X = 0.12, SPAN_Y = W / 2 - R - 0.02, HAND_X = 0.75;
/** How fast the wax slows a weight (m/s²); full power slides this far on an empty board. */
export const DECEL = 0.8, DMAX = 4.6;
/** How much of their closing speed two weights keep after a knock. */
const BOUNCE = 0.88;
const DT = 1 / 400, MAX_T = 12;

/** A weight on the board: `n` 0..3 are the first side's, 4..7 the second's. */
export interface Weight { n: number; x: number; y: number; on: boolean }
export const sideOf = (n: number) => (n < 4 ? 0 : 1);

/** The speed that slides a weight `power` (0..1) of DMAX on an empty board. */
export const speedFor = (power: number) => Math.sqrt(2 * DECEL * DMAX * Math.max(0, Math.min(1, power)));
/** A slide: let go at (x, y), heading `angle` (radians off straight down the board). */
export interface Slide { x: number; y: number; vx: number; vy: number }
export function slide(y: number, angle: number, power: number, x = START_X): Slide {
  const v = speedFor(power);
  return { x: Math.max(R, Math.min(HAND_X, x)), y: Math.max(-SPAN_Y, Math.min(SPAN_Y, y)), vx: v * Math.cos(angle), vy: v * Math.sin(angle) };
}

/** What a slide did: the weights that went off the board (over the end or into a gutter), how long it took. */
export interface SlideEvents { fell: number[]; time: number; first: number }
/** Hears each knock (two weights' closing speed), and the moment. */
export type Knock = (speed: number, t: number) => void;

/** Plays a slide out: weight `n` let go at (x, y) at (vx, vy) among `weights` (changed in place,
 *  the thrown one added). `frame` sees the board as it moves (the replay). */
export function simulate(weights: Weight[], n: number, sl: Slide, frame?: (t: number) => void, knock?: Knock): SlideEvents {
  let w = weights.find((q) => q.n === n);
  if (!w) { w = { n, x: sl.x, y: sl.y, on: true }; weights.push(w); }
  Object.assign(w, { x: sl.x, y: sl.y, on: true });
  const vx = weights.map(() => 0), vy = weights.map(() => 0);
  const i0 = weights.indexOf(w);
  vx[i0] = sl.vx; vy[i0] = sl.vy;
  const fell: number[] = [];
  let first = -1, t = 0;
  const step = DECEL * DT, touch = 4 * R * R;
  while (t < MAX_T) {
    let moving = false;
    for (let i = 0; i < weights.length; i++) {
      const q = weights[i];
      if (!q.on || (vx[i] === 0 && vy[i] === 0)) continue;
      const s = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]), ns = s - step;
      if (ns <= 0) { vx[i] = 0; vy[i] = 0; continue; }
      vx[i] *= ns / s; vy[i] *= ns / s;
      q.x += vx[i] * DT; q.y += vy[i] * DT;
      moving = true;
      // Over the end into the pit, off a side into the gutter, or knocked back off your own end.
      if (q.x > L || q.x < 0 || q.y > W / 2 || q.y < -W / 2) { q.on = false; vx[i] = 0; vy[i] = 0; fell.push(q.n); }
    }
    for (let i = 0; i < weights.length; i++) {
      const a = weights[i];
      if (!a.on) continue;
      for (let j = i + 1; j < weights.length; j++) {
        const b = weights[j];
        if (!b.on) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= touch) continue;
        const d = Math.sqrt(d2) || 1e-9, nx = dx / d, ny = dy / d;
        const close = (vx[i] - vx[j]) * nx + (vy[i] - vy[j]) * ny;
        if (close > 0) {
          const imp = ((1 + BOUNCE) / 2) * close;
          vx[i] -= imp * nx; vy[i] -= imp * ny; vx[j] += imp * nx; vy[j] += imp * ny;
          if (first < 0) first = i === i0 ? b.n : j === i0 ? a.n : -1;
          knock?.(close, t);
        }
        // Apart again, half each.
        const push = (2 * R - d) / 2;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
      }
    }
    t += DT;
    frame?.(t);
    if (!moving) break;
  }
  return { fell, time: t, first };
}

/** What a weight at `x` scores where it lies: 0 short of the foul line (dead), 1, 2, 3, or 4 hanging
 *  over the end. A weight on a line counts the lower. */
export function zoneOf(x: number): number {
  if (x + R > L) return 4;
  if (x - R > THREE) return 3;
  if (x - R > TWO) return 2;
  if (x - R > FOUL) return 1;
  return 0;
}

/** The frame as it lies: the side with the weight furthest down scores each of theirs past the
 *  other side's furthest (-1: nobody on the board). */
export function frameScore(weights: Weight[]): { side: number; points: number } {
  const live = weights.filter((q) => q.on && zoneOf(q.x) > 0);
  if (!live.length) return { side: -1, points: 0 };
  const lead = live.reduce((a, b) => (b.x > a.x ? b : a));
  const side = sideOf(lead.n);
  const theirs = Math.max(-1, ...live.filter((q) => sideOf(q.n) !== side).map((q) => q.x));
  return { side, points: live.filter((q) => sideOf(q.n) === side && q.x > theirs).reduce((a, q) => a + zoneOf(q.x), 0) };
}
