// MUDCROSS's tracks (the racer cabinet; ported from MUDLINE's track builder, the mudline repo,
// src/track/build.ts, single-screen and without bridges). A track is a closed loop of control points
// smoothed into a centerline sampled every 2 px, its hazards laid along it, and a signed-distance map
// of the screen (negative is the track) that the trucks bounce off. Built once per track and shared.

export const DIRT = 0, MUD = 1, WATER = 2, JUMP = 3, WHOOPS = 4;
export type FeatureType = 'mud' | 'water' | 'jump' | 'whoops';
export interface Feature { type: FeatureType; at: number; len?: number; power?: number }

export interface TrackDef {
  id: string;
  name: string;
  /** Its look (client/arcade/racer/painter.ts). */
  theme: 'stadium' | 'clay' | 'dusk';
  laps: number;
  /** Half the track's width, px. */
  half: number;
  /** Closed loop of control points on a 480 x 270 screen; the start line is on the first. */
  points: [number, number][];
  /** `at`: a fraction of the lap from the start line; `len` in px; `power` scales a jump. */
  features: Feature[];
}

export interface Track {
  def: TrackDef;
  w: number; h: number;
  /** Centerline samples, ~2 px apart: position, unit tangent, surface, 0..1 through its feature, jump shadow, jump power. */
  n: number; half: number;
  sx: Float32Array; sy: Float32Array; tx: Float32Array; ty: Float32Array;
  sampleSurf: Uint8Array; sampleRel: Float32Array; sampleShade: Uint8Array; samplePow: Float32Array;
  /** Per screen pixel: signed distance to the track's edge (negative on it), the nearest sample, the surface. */
  sd: Float32Array; near: Uint16Array; surf: Uint8Array;
}

export const SCREEN_W = 480, SCREEN_H = 270;
const SPACING = 2, FAR = 10;
const SURF: Record<FeatureType, number> = { mud: MUD, water: WATER, jump: JUMP, whoops: WHOOPS };
const DEF_LEN: Record<FeatureType, number> = { mud: 44, water: 34, jump: 12, whoops: 64 };

const cr = (a: number, b: number, c: number, d: number, t: number) =>
  0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);

/** The control loop as a Catmull-Rom spline, resampled at even spacing. */
function resample(points: [number, number][]): { xs: number[]; ys: number[] } {
  const m = points.length, dx: number[] = [], dy: number[] = [], SUB = 24;
  for (let i = 0; i < m; i++) {
    const p0 = points[(i + m - 1) % m], p1 = points[i], p2 = points[(i + 1) % m], p3 = points[(i + 2) % m];
    for (let k = 0; k < SUB; k++) { dx.push(cr(p0[0], p1[0], p2[0], p3[0], k / SUB)); dy.push(cr(p0[1], p1[1], p2[1], p3[1], k / SUB)); }
  }
  const dn = dx.length, cum = [0];
  for (let i = 0; i < dn; i++) { const j = (i + 1) % dn; cum.push(cum[i] + Math.hypot(dx[j] - dx[i], dy[j] - dy[i])); }
  const total = cum[dn], n = Math.round(total / SPACING), xs: number[] = [], ys: number[] = [];
  let seg = 0;
  for (let i = 0; i < n; i++) {
    const d = (i / n) * total;
    while (cum[seg + 1] < d) seg++;
    const f = (d - cum[seg]) / Math.max(1e-6, cum[seg + 1] - cum[seg]), j = (seg + 1) % dn;
    xs.push(dx[seg] + (dx[j] - dx[seg]) * f);
    ys.push(dy[seg] + (dy[j] - dy[seg]) * f);
  }
  return { xs, ys };
}

function buildTrack(def: TrackDef): Track {
  const w = SCREEN_W, h = SCREEN_H, half = def.half;
  const { xs, ys } = resample(def.points);
  const n = xs.length, sx = Float32Array.from(xs), sy = Float32Array.from(ys);
  const tx = new Float32Array(n), ty = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n, l = Math.hypot(sx[b] - sx[a], sy[b] - sy[a]) || 1;
    tx[i] = (sx[b] - sx[a]) / l; ty[i] = (sy[b] - sy[a]) / l;
  }
  const sampleSurf = new Uint8Array(n), sampleRel = new Float32Array(n), sampleShade = new Uint8Array(n), samplePow = new Float32Array(n).fill(1);
  for (const f of def.features) {
    const i0 = Math.round(f.at * n), count = Math.max(2, Math.round((f.len ?? DEF_LEN[f.type]) / SPACING));
    for (let k = 0; k < count; k++) {
      const i = (i0 + k) % n;
      sampleSurf[i] = SURF[f.type]; sampleRel[i] = k / (count - 1); samplePow[i] = f.power ?? 1;
    }
    if (f.type === 'jump') for (let k = 0; k < 3; k++) sampleShade[(i0 + count + k) % n] = 1;
  }
  const sd = new Float32Array(w * h).fill(FAR), near = new Uint16Array(w * h), R = half + FAR;
  for (let i = 0; i < n; i++) {
    const x0 = Math.max(0, Math.floor(sx[i] - R)), x1 = Math.min(w - 1, Math.ceil(sx[i] + R));
    const y0 = Math.max(0, Math.floor(sy[i] - R)), y1 = Math.min(h - 1, Math.ceil(sy[i] + R));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x + 0.5 - sx[i], y + 0.5 - sy[i]) - half, p = y * w + x;
      if (d < sd[p]) { sd[p] = d; near[p] = i; }
    }
  }
  const surf = new Uint8Array(w * h);
  for (let p = 0; p < surf.length; p++) surf[p] = sd[p] < 0 ? sampleSurf[near[p]] : DIRT;
  return { def, w, h, n, half, sx, sy, tx, ty, sampleSurf, sampleRel, sampleShade, samplePow, sd, near, surf };
}

const built = new Map<string, Track>();
/** A track, built the first time it's asked for. */
export function trackOf(def: TrackDef): Track {
  let t = built.get(def.id);
  if (!t) built.set(def.id, (t = buildTrack(def)));
  return t;
}

/** Bilinear signed distance to the track's edge. */
export function sdAt(t: Track, x: number, y: number): number {
  const fx = Math.min(t.w - 1.001, Math.max(0, x - 0.5)), fy = Math.min(t.h - 1.001, Math.max(0, y - 0.5));
  const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0, p = y0 * t.w + x0;
  const a = t.sd[p] + (t.sd[p + 1] - t.sd[p]) * ax, b = t.sd[p + t.w] + (t.sd[p + t.w + 1] - t.sd[p + t.w]) * ax;
  return a + (b - a) * ay;
}

const cell = (t: Track, x: number, y: number) => Math.min(t.h - 1, Math.max(0, y | 0)) * t.w + Math.min(t.w - 1, Math.max(0, x | 0));
export const surfAt = (t: Track, x: number, y: number): number => t.surf[cell(t, x, y)];
/** The centerline sample closest to a point. */
export const nearAt = (t: Track, x: number, y: number): number => t.near[cell(t, x, y)];

/** Signed sample-index difference, wrapped to (-n/2, n/2]. */
export function wrapIdx(t: Track, d: number): number {
  d = ((d % t.n) + t.n) % t.n;
  return d > t.n / 2 ? d - t.n : d;
}
