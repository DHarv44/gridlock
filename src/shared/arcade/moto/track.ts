// HOLESHOT's tracks: one dirt profile shared by the four lanes (kickers, tabletops, doubles, whoops),
// and things in single lanes (mud, puddles, hay bales). Each track is laid out from its own little
// recipe, so it's the same every time. Metres; x along the track, h up.
export const RES = 0.25;
export const LANES = 4;
export const START_X = 6;

export type Patch = { x: number; len: number; lane: number; kind: 'mud' | 'puddle' };
export interface Bale { x: number; lane: number }
export interface Track {
  name: string; length: number; qual: number;
  /** Ground height every RES metres. */
  h: Float32Array;
  /** The stretches of whoops (where the bumps slow a bike that isn't up on its back wheel). */
  whoops: [number, number][];
  patches: Patch[]; bales: Bale[];
}

export interface Recipe { name: string; seed: number; features: number; tall: number; mud: number; bales: number; whoops: number }
export const TRACKS: Recipe[] = [
  { name: 'GRAVEL PIT', seed: 11, features: 14, tall: 2.2, mud: 2, bales: 3, whoops: 1 },
  { name: 'RIVER BOTTOM', seed: 23, features: 16, tall: 2.6, mud: 5, bales: 4, whoops: 2 },
  { name: 'COUNTY FAIR', seed: 37, features: 18, tall: 3.2, mud: 3, bales: 6, whoops: 2 },
  { name: 'MIDNIGHT CUP', seed: 53, features: 20, tall: 3.6, mud: 4, bales: 8, whoops: 3 },
];

function rng(seed: number): () => number {
  let a = seed | 0;
  return () => {
    let t = (a = (a + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const cache = new Map<string, Track>();

export function trackOf(r: Recipe): Track {
  const hit = cache.get(r.name);
  if (hit) return hit;
  const rand = rng(r.seed);
  // Lay the jumps first, a stretch of flat between each, then the whoops and the lanes' things.
  type Seg = [number, number, number]; // from x, to x, height at the far end (straight between)
  const segs: Seg[] = [];
  let x = 40;
  const whoops: [number, number][] = [];
  const whoopAt = new Set<number>();
  for (let i = 0; i < r.whoops; i++) whoopAt.add(2 + Math.floor((i + 0.5) * (r.features - 3) / r.whoops));
  for (let i = 0; i < r.features; i++) {
    if (whoopAt.has(i)) { const n = 6 + Math.floor(rand() * 5); whoops.push([x, x + n * 2]); x += n * 2 + 14; continue; }
    const h = 1 + rand() * (r.tall - 1), up = h * (2.2 + rand() * 1.2), kind = rand();
    if (kind < 0.4) { // A kicker: up, and a steep drop.
      segs.push([x, x + up, h], [x + up, x + up + 0.8, 0]);
      x += up + 0.8 + 16 + rand() * 10;
    } else if (kind < 0.75) { // A tabletop: up, across the top, down the far side.
      const top = 4 + rand() * 8, down = h * (2.4 + rand());
      segs.push([x, x + up, h], [x + up, x + up + top, h], [x + up + top, x + up + top + down, 0]);
      x += up + top + down + 12 + rand() * 8;
    } else { // A double: a kicker, a gap, a landing ramp.
      const gap = 6 + rand() * 6, down = h * 2.6;
      segs.push([x, x + up, h], [x + up, x + up + 0.8, 0], [x + up + 0.8 + gap, x + up + 0.8 + gap + 1.2, h * 0.85], [x + up + 2 + gap, x + up + 2 + gap + down, 0]);
      x += up + 2 + gap + down + 14 + rand() * 8;
    }
  }
  const length = x + 20;
  const n = Math.ceil(length / RES) + 2, h = new Float32Array(n);
  for (const [a, b, top] of segs) {
    // Each piece runs straight from the height where it starts to `top`.
    const i0 = Math.round(a / RES), i1 = Math.round(b / RES), from = h[i0];
    for (let i = i0; i <= i1 && i < n; i++) h[i] = from + (top - from) * ((i - i0) / Math.max(1, i1 - i0));
  }
  for (const [a, b] of whoops) for (let i = Math.round(a / RES); i <= Math.round(b / RES); i++) h[i] = 0.35 * Math.sin(((i * RES - a) / 2) * Math.PI) ** 2;
  // Mud, puddles and bales on the flat, a lane or two each, never all four lanes.
  const flat = (at: number, len: number) => { for (let i = Math.round(at / RES); i <= Math.round((at + len) / RES); i++) if (h[i] !== 0) return false; return true; };
  const patches: Patch[] = [], bales: Bale[] = [];
  const spot = (len: number) => { for (let k = 0; k < 40; k++) { const at = 30 + rand() * (length - 60); if (flat(at - 3, len + 6)) return at; } return -1; };
  for (let i = 0; i < r.mud; i++) { const at = spot(7), lane = Math.floor(rand() * LANES); if (at > 0) patches.push({ x: at, len: 4 + rand() * 4, lane, kind: 'mud' }, ...(rand() < 0.5 ? [{ x: at, len: 5, lane: (lane + 1) % LANES, kind: 'mud' as const }] : [])); }
  for (let i = 0; i < 3 + Math.floor(r.features / 5); i++) { const at = spot(2); if (at > 0) patches.push({ x: at, len: 2, lane: Math.floor(rand() * LANES), kind: 'puddle' }); }
  for (let i = 0; i < r.bales; i++) { const at = spot(1), lane = Math.floor(rand() * LANES); if (at > 0) { bales.push({ x: at, lane }); if (rand() < 0.4) bales.push({ x: at, lane: (lane + 2) % LANES }); } }
  // The time to beat: steady throttle all the way, and a little for the landings.
  const qual = Math.round(length / 12.5 + r.features * 0.25 + 3);
  const t: Track = { name: r.name, length, qual, h, whoops, patches, bales };
  cache.set(r.name, t);
  return t;
}

export const groundAt = (t: Track, x: number) => {
  const f = x / RES, i = Math.max(0, Math.min(t.h.length - 2, Math.floor(f))), u = f - i;
  return t.h[i] + (t.h[i + 1] - t.h[i]) * Math.max(0, Math.min(1, u));
};
export const slopeAt = (t: Track, x: number) => (groundAt(t, x + RES) - groundAt(t, x - RES)) / (2 * RES);
export const inWhoops = (t: Track, x: number) => t.whoops.some(([a, b]) => x >= a && x <= b);
export const patchAt = (t: Track, x: number, lane: number) => t.patches.find((p) => p.lane === lane && x >= p.x && x <= p.x + p.len);
