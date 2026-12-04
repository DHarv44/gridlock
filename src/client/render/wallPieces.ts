// More things that hang on a room's walls (render/wallItems.ts has the first set; render/wallDecor.ts
// mixes them by venue): a mirror, a lit wall sconce, an office whiteboard, a workshop's pegboard of
// tools, a framed certificate, a bar's chalkboard, a calendar, a precinct's pinned city map, a shelf of
// books with a plant, coat hooks with a coat or two, and in an older era a mounted pair of antlers.
import type { Item } from './wallItems';
import { type Face, lines, type WallBuilder } from './wallKit';

export type PieceKind = 'mirror' | 'sconce' | 'whiteboard' | 'pegboard' | 'certificate' | 'chalkboard' | 'calendar' | 'citymap' | 'shelf' | 'coathooks' | 'antlers';

const BOOKS = ['#7a2a24', '#24476a', '#2f5a3a', '#b08a3a', '#5a3a6a', '#d8ccb0', '#2a2a2a', '#8a5a2a'];
const COATS = ['#2a2d33', '#6a4a30', '#3a4a5a', '#7a2a24', '#4a4a3a'];

/** A plain frame `off` deep with a panel of `fill` set in it. */
function panel(b: WallBuilder, f: Face, s0: number, s1: number, y0: number, y1: number, frame: string, fill: string, F = 0.04): void {
  b.slab(f, s0, s1, y0, y1, 0, 0.025, frame);
  b.slab(f, s0 + F, s1 - F, y0 + F, y1 - F, 0.025, 0.03, fill);
}

export const PIECES: Record<PieceKind, Item> = {
  mirror: { w: 0.6, y0: 1.2, y1: 2.0, draw: (b, f, s, rng) => {
    panel(b, f, s - 0.3, s + 0.3, 1.2, 2.0, rng.pick(['#2a1a10', '#a8843a', '#1c1c1c']), '#8fa3ab', 0.05);
    // A bright streak where it catches the room's light.
    b.slab(f, s - 0.18, s - 0.1, 1.35, 1.85, 0.03, 0.033, '#c9d8dd');
  } },
  sconce: { w: 0.24, y0: 1.75, y1: 2.1, draw: (b, f, s) => {
    b.slab(f, s - 0.05, s + 0.05, 1.78, 1.96, 0, 0.015, '#a8843a');
    b.slab(f, s - 0.015, s + 0.015, 1.84, 1.87, 0.015, 0.11, '#a8843a');
    b.slab(f, s - 0.09, s + 0.09, 1.87, 2.06, 0.05, 0.19, '#ffd9a0', true);
  } },
  whiteboard: { w: 1.6, y0: 0.95, y1: 1.95, draw: (b, f, s, rng) => {
    panel(b, f, s - 0.8, s + 0.8, 0.95, 1.95, '#b9bdc2', '#f6f6f4', 0.03);
    lines(b, f, s - 0.7, s - 0.05, 1.3, 1.85, 0.03, rng.pick(['#1f4fa0', '#1c1c1c']), rng);
    lines(b, f, s + 0.1, s + 0.7, 1.5, 1.85, 0.03, '#b8322e', rng);
    b.slab(f, s + 0.15, s + 0.6, 1.08, 1.4, 0.03, 0.034, '#f2d24a');
    b.slab(f, s - 0.6, s + 0.6, 0.93, 0.96, 0.02, 0.08, '#9aa0a6');
    for (const [a, c] of [[-0.3, '#1c1c1c'], [-0.2, '#b8322e'], [-0.1, '#1f4fa0']] as const) b.slab(f, s + a, s + a + 0.08, 0.96, 0.98, 0.04, 0.06, c);
  } },
  pegboard: { w: 1.2, y0: 1.0, y1: 2.0, draw: (b, f, s, rng) => {
    b.slab(f, s - 0.6, s + 0.6, 1.0, 2.0, 0, 0.02, '#b08a5a');
    // Tools hung on it: spanners and screwdrivers in a row, a hammer, a saw.
    for (let k = 0; k < 6; k++) {
      const a = s - 0.5 + k * 0.07, h = 0.12 + k * 0.025;
      b.slab(f, a, a + 0.025, 1.86 - h, 1.86, 0.02, 0.035, '#8d949b');
    }
    for (let k = 0; k < 4; k++) {
      const a = s + 0.05 + k * 0.08;
      b.slab(f, a, a + 0.02, 1.62, 1.72, 0.02, 0.035, '#9aa0a6');
      b.slab(f, a - 0.01, a + 0.03, 1.72, 1.86, 0.02, 0.045, rng.pick(['#c0392b', '#e8c21a', '#1f5fa0']));
    }
    b.slab(f, s - 0.48, s - 0.18, 1.3, 1.34, 0.02, 0.045, '#6a4a2e');
    b.slab(f, s - 0.5, s - 0.42, 1.27, 1.39, 0.02, 0.05, '#3a3c40');
    b.slab(f, s + 0.05, s + 0.5, 1.12, 1.32, 0.02, 0.026, '#b9bdc2');
    b.slab(f, s + 0.42, s + 0.55, 1.15, 1.3, 0.02, 0.045, '#7a2a24');
  } },
  certificate: { w: 0.36, y0: 1.45, y1: 1.75, draw: (b, f, s, rng) => {
    panel(b, f, s - 0.18, s + 0.18, 1.45, 1.75, rng.pick(['#1c1c1c', '#6a4a2e', '#a8843a']), '#f4efe0', 0.025);
    lines(b, f, s - 0.13, s + 0.13, 1.55, 1.7, 0.03, '#4a4a48', rng);
    b.disc(f, s + 0.1, 1.51, 0.025, 0.03, 0.036, '#c9a227');
  } },
  chalkboard: { w: 0.9, y0: 1.2, y1: 2.1, draw: (b, f, s, rng) => {
    panel(b, f, s - 0.45, s + 0.45, 1.2, 2.1, '#4a301c', '#2a332e', 0.05);
    b.slab(f, s - 0.3, s + 0.3, 1.93, 2.0, 0.03, 0.033, '#f2ead8');
    lines(b, f, s - 0.35, s + 0.2, 1.32, 1.86, 0.03, '#d8d4c8', rng);
    for (let k = 0; k < 6; k++) b.slab(f, s + 0.25, s + 0.35, 1.81 - k * 0.07, 1.83 - k * 0.07, 0.03, 0.034, '#f7c62f');
  } },
  calendar: { w: 0.34, y0: 1.3, y1: 1.85, draw: (b, f, s, rng) => {
    b.slab(f, s - 0.17, s + 0.17, 1.3, 1.85, 0, 0.006, '#f4f1ea');
    b.slab(f, s - 0.15, s + 0.15, 1.6, 1.83, 0.006, 0.009, rng.pick(['#3a6b8a', '#8a5a3a', '#3a7a4a', '#c0392b']));
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) {
      const a = s - 0.15 + c * 0.043, y = 1.33 + r * 0.05;
      b.slab(f, a, a + 0.032, y, y + 0.035, 0.006, 0.008, r === 2 && c === 3 ? '#c0392b' : '#d8d4cc');
    }
    b.slab(f, s - 0.01, s + 0.01, 1.84, 1.87, 0, 0.012, '#2a2a2a');
  } },
  citymap: { w: 1.6, y0: 1.05, y1: 1.95, draw: (b, f, s, rng) => {
    panel(b, f, s - 0.8, s + 0.8, 1.05, 1.95, '#2a2a2a', '#e8e2cc', 0.03);
    b.slab(f, s + 0.35, s + 0.77, 1.08, 1.92, 0.03, 0.032, '#8fb7d9');
    for (let k = 0; k < 4; k++) b.slab(f, s - 0.6 + k * 0.28, s - 0.48 + k * 0.28, 1.2 + rng.range(0, 0.4), 1.4 + rng.range(0.1, 0.4), 0.03, 0.032, '#9cc49a');
    for (let k = 1; k < 9; k++) b.slab(f, s - 0.77 + k * 0.13, s - 0.765 + k * 0.13, 1.08, 1.92, 0.032, 0.034, '#b0a890');
    for (let k = 1; k < 6; k++) b.slab(f, s - 0.77, s + 0.35, 1.05 + k * 0.15, 1.055 + k * 0.15, 0.032, 0.034, '#b0a890');
    for (let k = rng.int(6, 11); k > 0; k--) {
      const a = rng.range(s - 0.7, s + 0.3), y = rng.range(1.12, 1.88);
      b.slab(f, a, a + 0.02, y, y + 0.02, 0.034, 0.05, rng.pick(['#c0392b', '#c0392b', '#1f5fa0', '#e8c21a']));
    }
  } },
  shelf: { w: 0.9, y0: 1.3, y1: 1.85, draw: (b, f, s, rng) => {
    const wood = rng.pick(['#6a4a2e', '#f0ebe0', '#2a2a2a']);
    b.slab(f, s - 0.45, s + 0.45, 1.45, 1.48, 0, 0.22, wood);
    for (const a of [s - 0.35, s + 0.33]) b.slab(f, a, a + 0.02, 1.32, 1.45, 0, 0.18, '#3a3a3a');
    let a = s - 0.42;
    for (const end = s + rng.range(0, 0.2); a < end; ) {
      const w = rng.range(0.025, 0.05), h = rng.range(0.17, 0.25);
      b.slab(f, a, a + w, 1.48, 1.48 + h, 0.02, 0.19, rng.pick(BOOKS));
      a += w + 0.003;
    }
    b.slab(f, s + 0.24, s + 0.36, 1.48, 1.58, 0.05, 0.16, '#b0603a');
    b.slab(f, s + 0.21, s + 0.39, 1.58, 1.76, 0.03, 0.18, '#3f7a3a');
  } },
  coathooks: { w: 1.0, y0: 1.0, y1: 1.8, draw: (b, f, s, rng) => {
    b.slab(f, s - 0.45, s + 0.45, 1.68, 1.78, 0, 0.025, '#6a4a2e');
    for (let k = 0; k < 4; k++) {
      const a = s - 0.33 + k * 0.22;
      b.slab(f, a - 0.012, a + 0.012, 1.7, 1.74, 0.025, 0.08, '#a8843a');
      if (rng.chance(0.45)) b.slab(f, a - 0.16, a + 0.16, 1.0 + rng.range(0, 0.25), 1.72, 0.03, 0.15, rng.pick(COATS));
    }
  } },
  antlers: { w: 0.7, y0: 1.85, y1: 2.45, draw: (b, f, s) => {
    b.slab(f, s - 0.14, s + 0.14, 1.95, 2.25, 0, 0.03, '#5a3a22');
    b.slab(f, s - 0.07, s + 0.07, 1.98, 2.2, 0.03, 0.25, '#7a5a3a');
    for (const d of [-1, 1]) {
      b.slab(f, s + d * 0.04, s + d * 0.3, 2.2, 2.24, 0.12, 0.15, '#d8ccb0');
      for (const t of [0.12, 0.2, 0.28]) b.slab(f, s + d * t - 0.015, s + d * t + 0.015, 2.24, 2.36 + (t === 0.2 ? 0.06 : 0), 0.12, 0.15, '#d8ccb0');
    }
  } },
};
