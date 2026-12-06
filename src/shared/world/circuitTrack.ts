// A racing circuit's shapes (world/circuit.ts lays the site out; docs/SPEEDWAY.md): the oval and the
// courses that share its straights, as closed center lines in the circuit's frame (`u` along the oval,
// `w` across it, + toward the front stretch), spaced evenly; and the oval's banking. Server and clients
// both run this: arithmetic and square roots only, no trig (the turns are rational-parametrized half
// circles, a course's corners quadratic curves), so every machine gets the same points.
import type { CircuitSpec, CourseKind } from '../packs/types';

export type Pt = [number, number];
/** Points along a center line, this far apart (m). */
export const STEP = 4;

/** A course: its center line (u, w pairs, closed, STEP apart, from the start/finish line in the
 *  direction of racing), its length and width. */
export interface CourseLine { name: string; kind: CourseKind; width: number; pts: Pt[]; length: number }

const dist = (a: Pt, b: Pt) => Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);

/** `pts` (a closed loop) again with its points `step` apart along it; and its length. */
export function resample(pts: Pt[], step = STEP): { pts: Pt[]; length: number } {
  const n = pts.length, cum = [0];
  for (let i = 0; i < n; i++) cum.push(cum[i] + dist(pts[i], pts[(i + 1) % n]));
  const length = cum[n], m = Math.max(3, Math.round(length / step)), out: Pt[] = [];
  let k = 0;
  for (let j = 0; j < m; j++) {
    const s = (j * length) / m;
    while (cum[k + 1] < s) k++;
    const a = pts[k], b = pts[(k + 1) % n], t = (s - cum[k]) / Math.max(1e-9, cum[k + 1] - cum[k]);
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return { pts: out, length };
}

/** The point `s` along an evenly spaced loop of `length` (wrapping). */
export function at(line: { pts: Pt[]; length: number }, s: number): Pt {
  const n = line.pts.length, x = ((((s / line.length) * n) % n) + n) % n, i = Math.floor(x), t = x - i;
  const a = line.pts[i], b = line.pts[(i + 1) % n];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/** The oval's center line from the start/finish line (the front stretch's middle), counterclockwise:
 *  down the front stretch toward -u, around turns 1-2, up the back stretch, around turns 3-4. */
export function ovalLine(o: CircuitSpec['oval']): { pts: Pt[]; length: number } {
  const h = o.straight / 2, R = o.radius, pts: Pt[] = [];
  const straight = (u0: number, u1: number, w: number) => {
    const n = Math.max(1, Math.round(Math.abs(u1 - u0) / STEP));
    for (let k = 0; k < n; k++) pts.push([u0 + ((u1 - u0) * k) / n, w]);
  };
  // A half circle: t from -1 to 1 is the angle from -90 to 90 degrees off the turn's axis.
  const turn = (c: number, side: 1 | -1) => {
    for (let k = 0; k < 64; k++) {
      const t = -1 + (2 * k) / 64, q = 1 + t * t, cs = (1 - t * t) / q, sn = (2 * t) / q;
      pts.push(side < 0 ? [c - R * cs, -R * sn] : [c + R * cs, R * sn]);
    }
  };
  straight(0, -h, R);
  turn(-h, -1);
  straight(-h, h, -R);
  turn(h, 1);
  straight(h, 0, R);
  return resample(pts);
}

/** Every course: the oval's own and the road courses (`spec.courses`), each built from its legs, its
 *  corners rounded. Where a run of the oval meets control points, its end is rounded a little too. */
export function courseLines(spec: CircuitSpec): CourseLine[] {
  const oval = ovalLine(spec.oval);
  const out: CourseLine[] = [{ name: spec.oval.name, kind: spec.kind, width: spec.oval.width, ...oval }];
  for (const c of spec.courses) {
    const raw: [number, number, number][] = [];
    for (const leg of c.legs) {
      if ('oval' in leg) {
        const s0 = leg.oval[0], s1 = leg.oval[1] > s0 ? leg.oval[1] : oval.length;
        const first = raw.length;
        for (let s = s0; s < s1 - STEP / 2; s += STEP) raw.push([...at(oval, s), 0]);
        // Rounded where it meets a course's own points.
        if (raw.length > first) { raw[first][2] = JOIN; raw[raw.length - 1][2] = JOIN; }
      } else for (const v of leg.via) raw.push([v[0], v[1], v[2]]);
    }
    const line = resample(rounded(raw));
    out.push({ name: c.name, kind: c.kind, width: c.width, ...line });
  }
  return out;
}
/** How far either side of a junction between the oval and a course's points its curve starts. */
const JOIN = 12;

/** A loop of control points with each corner (`[u, w, corner]`, corner > 0) rounded by a quadratic
 *  curve starting `corner` before it and ending `corner` after (no more than halfway to a neighbor). */
function rounded(raw: [number, number, number][]): Pt[] {
  const n = raw.length, out: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const [u, w, c] = raw[i];
    if (c <= 0) { out.push([u, w]); continue; }
    const A = raw[(i + n - 1) % n], B = raw[(i + 1) % n], P: Pt = [u, w];
    const ka = Math.min(c / Math.max(1e-6, dist(P, [A[0], A[1]])), 0.5), kb = Math.min(c / Math.max(1e-6, dist(P, [B[0], B[1]])), 0.5);
    const p1: Pt = [u + (A[0] - u) * ka, w + (A[1] - w) * ka], p2: Pt = [u + (B[0] - u) * kb, w + (B[1] - w) * kb];
    const m = Math.max(4, Math.ceil(c / 2));
    for (let k = 0; k <= m; k++) {
      const t = k / m, a = (1 - t) * (1 - t), b = 2 * t * (1 - t), d = t * t;
      out.push([a * p1[0] + b * u + d * p2[0], a * p1[1] + b * w + d * p2[1]]);
    }
  }
  return out;
}

/** How far a point (in the circuit's frame) is out from the oval's middle: across the straights, from
 *  the turn's middle on the turns; and how banked the track is there (0 flat, 1 the turns' full bank,
 *  easing in along the straights' ends). */
export function ovalPlace(o: CircuitSpec['oval'], u: number, w: number): { d: number; bank: number } {
  const h = o.straight / 2, au = Math.abs(u);
  const d = au <= h ? Math.abs(w) : Math.sqrt((au - h) ** 2 + w * w);
  const bank = Math.max(0, Math.min(1, (au - (h - o.ease)) / o.ease));
  return { d, bank };
}

/** On the oval's banked track (its width, the wall's gap and a little of the apron): how banked
 *  (0-1), for the physics' turning (sim/physics.ts); 0 off it. */
export function ovalBank(o: CircuitSpec['oval'], u: number, w: number): number {
  const { d, bank } = ovalPlace(o, u, w);
  return d >= o.radius - o.width / 2 - 2 && d <= o.radius + o.width / 2 + 3 ? bank : 0;
}

/** The banked track's height (m) above the flat at a point, for drawing: rising from the inner edge
 *  to the outer at `slope` (the bank's rise a meter), level out to the wall. 0 off it. */
export function ovalLift(o: CircuitSpec['oval'], slope: number, u: number, w: number): number {
  const { d, bank } = ovalPlace(o, u, w), r0 = o.radius - o.width / 2;
  if (!bank || d < r0 || d > o.radius + o.width / 2 + 3) return 0;
  return Math.min(d - r0, o.width) * slope * bank;
}
