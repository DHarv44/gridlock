// A homeless camp's ground (world/camps.ts, world/campProps.ts), worked out along the alley (a) and
// across it (c, out from the line's middle). A way winds down it from the street end to the far end;
// everyone's spot sits off to one side or the other, near the wall or well out toward the middle,
// with a short leg out to the way. Whatever's set down keeps off the way, the legs, the spots and the
// viaduct's columns, so from every spot there's a clear walk out to the street and back
// (game/campLife.ts walks it). Shared: Rng and arithmetic only, no trig.
import type { Rng } from '../rng';

export interface Pt { a: number; c: number }
/** Something set down: its middle, and its half sizes along and across. */
export interface Box { a: number; c: number; ea: number; ec: number }

/** Kept clear (m either side): the way, a leg, a spot; and round a viaduct column. */
export const WAY = 0.85, LEG = 0.6, SPOT = 0.45, COLUMN = 0.35;
/** How far the way may wander from the line's middle (clear of the columns at 3.8), and its bends'
 *  spacing along the alley. */
const WIND = 2.3, BEND: [number, number] = [2.6, 3.6];

const sq = (x: number) => x * x;
/** Squared distance (m²) from a point to a box (0 inside it). */
const boxDist2 = (b: Box, k: Pt) => sq(Math.max(0, Math.abs(k.a - b.a) - b.ea)) + sq(Math.max(0, Math.abs(k.c - b.c) - b.ec));

/** Whether the line p-q comes within r of the box: checked every 0.15 m or so along it. */
function nearLine(b: Box, p: Pt, q: Pt, r: number): boolean {
  const n = Math.ceil(Math.max(Math.abs(q.a - p.a), Math.abs(q.c - p.c)) / 0.15) + 1, r2 = r * r;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    if (boxDist2(b, { a: p.a + (q.a - p.a) * t, c: p.c + (q.c - p.c) * t }) < r2) return true;
  }
  return false;
}

export class Ground {
  /** The way's bends, from the street end to the far end. */
  readonly way: Pt[] = [];
  private lanes: { p: Pt; q: Pt; r: number }[] = [];
  /** What's been set down, solid or not (nothing's set down on top of anything else). */
  readonly boxes: Box[] = [];

  /** `lo`..`hi` the camp along the alley; `edge` how far across from the middle things may reach;
   *  `columns` the viaduct's columns there. */
  constructor(readonly lo: number, readonly hi: number, readonly edge: number, private columns: Pt[]) {}

  /** The way from `from` (the street end) to `to` (the far end), wandering across as it goes. */
  lay(rng: Rng, from: number, to: number): void {
    const dir = to > from ? 1 : -1;
    let a = from, c = 0;
    this.way.push({ a, c });
    while ((to - a) * dir > 0.5) {
      a += dir * Math.min(rng.range(BEND[0], BEND[1]), (to - a) * dir);
      c = Math.max(-WIND, Math.min(WIND, c + rng.range(-1.4, 1.4)));
      this.way.push({ a, c });
    }
    for (let i = 0; i + 1 < this.way.length; i++) this.lanes.push({ p: this.way[i], q: this.way[i + 1], r: WAY });
  }

  /** The way's across at `a`, along its bends. */
  wayAt(a: number): number {
    const w = this.way;
    for (let i = 0; i + 1 < w.length; i++) {
      const p = w[i], q = w[i + 1];
      if ((a - p.a) * (a - q.a) <= 0) return p.a === q.a ? p.c : p.c + (q.c - p.c) * (a - p.a) / (q.a - p.a);
    }
    return Math.abs(a - w[0].a) < Math.abs(a - w[w.length - 1].a) ? w[0].c : w[w.length - 1].c;
  }

  /** The bend of the way nearest `p`. */
  nearest(p: Pt): number {
    let best = 0;
    this.way.forEach((q, i) => { if (sq(q.a - p.a) + sq(q.c - p.c) < sq(this.way[best].a - p.a) + sq(this.way[best].c - p.c)) best = i; });
    return best;
  }

  /** Keeps the line p-q clear (r m either side). False, and nothing kept, if something's on it. */
  lane(p: Pt, q: Pt, r: number): boolean {
    if (this.boxes.some((b) => nearLine(b, p, q, r))) return false;
    if (this.columns.some((k) => nearLine({ a: k.a, c: k.c, ea: 0, ec: 0 }, p, q, r + COLUMN))) return false;
    this.lanes.push({ p, q, r });
    return true;
  }

  /** Room for `b`: inside the camp, off the way, legs and spots, clear of the columns and of
   *  everything already set down. */
  free(b: Box, gap = 0.08): boolean {
    if (Math.abs(b.c) + b.ec > this.edge || b.a - b.ea < this.lo || b.a + b.ea > this.hi) return false;
    if (this.lanes.some((l) => nearLine(b, l.p, l.q, l.r))) return false;
    if (this.columns.some((k) => boxDist2(b, k) < sq(COLUMN + gap))) return false;
    return !this.boxes.some((o) => Math.abs(o.a - b.a) < o.ea + b.ea + gap && Math.abs(o.c - b.c) < o.ec + b.ec + gap);
  }

  /** Sets `b` down if there's room for it. */
  put(b: Box): boolean {
    if (!this.free(b)) return false;
    this.boxes.push(b);
    return true;
  }
}
