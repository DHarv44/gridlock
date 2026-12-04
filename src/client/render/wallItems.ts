// The things that hang on a room's walls, each drawn flat against a face (render/wallKit.ts) at eye
// height: framed prints and photos, gilt paintings, posters, a clock, a cork notice board, neon signs,
// a mounted TV, safety signs, blue hospital direction signs. Each knows how wide it is and how high it
// hangs, so render/wallDecor.ts can find it a clear stretch of wall.
import type { Rng } from '../../shared/rng';
import type { Face, WallBuilder } from './wallKit';

export type ItemKind = 'print' | 'photo' | 'painting' | 'poster' | 'clock' | 'notice' | 'neon' | 'tv' | 'safety' | 'wayfind';
export interface Item { w: number; y0: number; y1: number; draw: (b: WallBuilder, f: Face, s: number, rng: Rng) => void }

const ART = [['#2f5d8a', '#e3b04b', '#c8553d'], ['#3a6b4a', '#d9c9a3', '#8a3b2e'], ['#6a4c93', '#f1c40f', '#2c3e50'], ['#d35400', '#ecf0f1', '#16a085']];
const POSTER = ['#c0392b', '#2471a3', '#f1c40f', '#1e8449', '#7d3c98', '#e67e22'];
const NEON = ['#ff4fa3', '#3fd2ff', '#5dff7a', '#ffb43f', '#ff5a3c'];

/** Text: a few strips of `color` in rows down a panel. */
function lines(b: WallBuilder, f: Face, s0: number, s1: number, y0: number, y1: number, off: number, color: string, rng: Rng, glow = false): void {
  const rows = Math.max(1, Math.floor((y1 - y0) / 0.07));
  for (let k = 0; k < rows; k++) {
    const y = y1 - 0.04 - k * 0.07, len = (s1 - s0) * rng.range(0.45, 0.95);
    b.slab(f, s0, s0 + len, y - 0.022, y, off, off + 0.004, color, glow);
  }
}

/** A frame with a mat and a picture in it: blocks of colour (a print), or sky over land. */
function framed(b: WallBuilder, f: Face, s: number, w: number, y0: number, y1: number, frame: string, rng: Rng, land: boolean): void {
  const s0 = s - w / 2, s1 = s + w / 2, F = 0.04, M = land ? 0 : 0.05;
  b.slab(f, s0, s1, y0, y1, 0, 0.03, frame);
  b.slab(f, s0 + F, s1 - F, y0 + F, y1 - F, 0.03, 0.034, '#efebe2');
  const a0 = s0 + F + M, a1 = s1 - F - M, b0 = y0 + F + M, b1 = y1 - F - M;
  if (land) {
    const sky = rng.pick(['#8fb7d9', '#e9a86a', '#b9c7d6']), horizon = b0 + (b1 - b0) * rng.range(0.35, 0.55);
    b.slab(f, a0, a1, horizon, b1, 0.034, 0.038, sky);
    b.slab(f, a0, a1, b0, horizon, 0.034, 0.038, rng.pick(['#5a7a3a', '#7a6a4a', '#3a5a6a']));
    b.slab(f, a0 + (a1 - a0) * rng.range(0.1, 0.5), a1 - (a1 - a0) * rng.range(0.1, 0.4), horizon, horizon + (b1 - b0) * rng.range(0.08, 0.25), 0.038, 0.04, '#4a4a3a');
  } else {
    const pal = rng.pick(ART);
    b.slab(f, a0, a1, b0, b1, 0.034, 0.038, pal[0]);
    const m = a0 + (a1 - a0) * rng.range(0.3, 0.7), h = b0 + (b1 - b0) * rng.range(0.3, 0.7);
    b.slab(f, a0, m, b0, h, 0.038, 0.04, pal[1]);
    b.slab(f, m, a1, h, b1, 0.038, 0.04, pal[2]);
  }
}

export const ITEMS: Record<ItemKind, Item> = {
  print: { w: 0.7, y0: 1.25, y1: 1.95, draw: (b, f, s, rng) => framed(b, f, s, 0.7, 1.25, 1.95, rng.pick(['#1c1c1c', '#e8e4dc', '#6a4a2e']), rng, rng.chance(0.4)) },
  photo: { w: 0.45, y0: 1.45, y1: 1.85, draw: (b, f, s, rng) => {
    framed(b, f, s, 0.45, 1.45, 1.85, '#c8ccd2', rng, false);
    // Old black-and-white photos: the colours greyed out under a pale wash.
    b.slab(f, s - 0.17, s + 0.17, 1.51, 1.79, 0.041, 0.043, rng.pick(['#6d6d6d', '#8a8a86', '#4e4e4c']));
    b.slab(f, s - 0.08, s + 0.06, 1.51, 1.7, 0.043, 0.045, '#2e2e2e');
  } },
  painting: { w: 0.9, y0: 1.3, y1: 2.0, draw: (b, f, s, rng) => framed(b, f, s, 0.9, 1.3, 2.0, '#a8843a', rng, true) },
  poster: { w: 0.6, y0: 1.2, y1: 2.05, draw: (b, f, s, rng) => {
    const bg = rng.pick(POSTER), s0 = s - 0.3, s1 = s + 0.3;
    b.slab(f, s0, s1, 1.2, 2.05, 0, 0.004, bg);
    b.slab(f, s0 + 0.06, s1 - 0.06, 1.55, 1.95, 0.004, 0.008, rng.pick(['#f4f1ea', '#1c1c1c', '#f7dc6f']));
    lines(b, f, s0 + 0.06, s1 - 0.06, 1.26, 1.48, 0.004, '#f4f1ea', rng);
  } },
  clock: { w: 0.4, y0: 1.9, y1: 2.3, draw: (b, f, s, rng) => {
    b.disc(f, s, 2.1, 0.18, 0, 0.05, '#1e1e1e');
    b.disc(f, s, 2.1, 0.155, 0.05, 0.055, '#f4f1ea');
    const d = rng.chance(0.5) ? 0.09 : -0.09;
    b.slab(f, s - 0.01, s + 0.01, 2.1, 2.22, 0.055, 0.06, '#1e1e1e');
    b.slab(f, Math.min(s, s + d), Math.max(s, s + d), 2.09, 2.11, 0.06, 0.065, '#1e1e1e');
  } },
  notice: { w: 1.2, y0: 1.1, y1: 2.0, draw: (b, f, s, rng) => {
    const s0 = s - 0.6, s1 = s + 0.6;
    b.slab(f, s0, s1, 1.1, 2.0, 0, 0.025, '#6a4a2e');
    b.slab(f, s0 + 0.04, s1 - 0.04, 1.14, 1.96, 0.025, 0.03, '#b08a5a');
    for (let k = rng.int(5, 9); k > 0; k--) {
      const w = rng.range(0.16, 0.3), h = rng.range(0.2, 0.3), a = rng.range(s0 + 0.06, s1 - 0.06 - w), y = rng.range(1.17, 1.92 - h);
      b.slab(f, a, a + w, y, y + h, 0.03, 0.033, rng.pick(['#f4f1ea', '#f7f0b0', '#dfe9f2', '#f4f1ea']));
      b.slab(f, a + w / 2 - 0.01, a + w / 2 + 0.01, y + h - 0.03, y + h - 0.01, 0.033, 0.04, rng.pick(['#c0392b', '#2471a3', '#1e8449']));
    }
  } },
  neon: { w: 1.0, y0: 1.6, y1: 2.2, draw: (b, f, s, rng) => {
    const c = rng.pick(NEON), c2 = rng.pick(NEON), s0 = s - 0.48, s1 = s + 0.48, T = 0.025;
    // A tube round the edge, then the word in another colour.
    b.slab(f, s0, s1, 1.6, 1.6 + T, 0.04, 0.065, c, true);
    b.slab(f, s0, s1, 2.2 - T, 2.2, 0.04, 0.065, c, true);
    b.slab(f, s0, s0 + T, 1.6, 2.2, 0.04, 0.065, c, true);
    b.slab(f, s1 - T, s1, 1.6, 2.2, 0.04, 0.065, c, true);
    for (let k = 0, a = s0 + 0.1; k < 4 && a + 0.14 < s1 - 0.08; k++, a += 0.2) {
      b.slab(f, a, a + 0.14, 1.86, 1.86 + T, 0.04, 0.065, c2, true);
      b.slab(f, a + (k % 2 ? 0 : 0.115), a + (k % 2 ? 0 : 0.115) + T, 1.74, 1.98, 0.04, 0.065, c2, true);
    }
    for (const a of [s0 + 0.1, s1 - 0.1]) b.slab(f, a - 0.01, a + 0.01, 1.62, 2.18, 0, 0.04, '#2a2a2a');
  } },
  tv: { w: 1.1, y0: 1.85, y1: 2.5, draw: (b, f, s, rng) => {
    b.slab(f, s - 0.55, s + 0.55, 1.85, 2.5, 0.02, 0.1, '#141414');
    const sport = rng.chance(0.7);
    b.slab(f, s - 0.5, s + 0.5, 1.89, 2.46, 0.1, 0.104, sport ? '#3f8f4f' : '#2a4f8a', true);
    if (sport) for (const a of [-0.3, 0, 0.3]) b.slab(f, s + a - 0.006, s + a + 0.006, 1.89, 2.46, 0.104, 0.106, '#d8eed8', true);
    else b.slab(f, s - 0.5, s + 0.5, 1.89, 1.99, 0.104, 0.106, '#c0392b', true);
    b.slab(f, s - 0.08, s + 0.08, 2.0, 2.2, 0, 0.02, '#2a2a2a');
  } },
  safety: { w: 0.45, y0: 1.4, y1: 1.95, draw: (b, f, s, rng) => {
    const kind = rng.int(0, 2), s0 = s - 0.22, s1 = s + 0.22;
    b.slab(f, s0, s1, 1.4, 1.95, 0, 0.006, kind === 0 ? '#e8c21a' : '#f4f1ea');
    if (kind === 0) for (let k = 0; k < 4; k++) b.slab(f, s - 0.03 - k * 0.035, s + 0.03 + k * 0.035, 1.78 - k * 0.06, 1.84 - k * 0.06, 0.006, 0.009, '#1c1c1c');
    else b.disc(f, s, 1.75, 0.15, 0.006, 0.009, kind === 1 ? '#c0392b' : '#1f5fa0');
    lines(b, f, s0 + 0.04, s1 - 0.04, 1.44, 1.56, 0.006, '#1c1c1c', rng);
  } },
  wayfind: { w: 1.0, y0: 1.9, y1: 2.25, draw: (b, f, s, rng) => {
    b.slab(f, s - 0.5, s + 0.5, 1.9, 2.25, 0, 0.02, '#1f5fa0');
    lines(b, f, s - 0.42, s + 0.2, 1.95, 2.2, 0.02, '#f4f1ea', rng);
    b.slab(f, s + 0.27, s + 0.42, 2.03, 2.12, 0.02, 0.024, '#f4f1ea');
  } },
};
