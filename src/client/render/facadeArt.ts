// The facade tiles buildings are drawn with (render/facades.ts packs them into textures): one layer
// per style, each a grid of window cells (COLS x ROWS, CELL px square) seen as one floor's height by
// one window's width. Columns 0..5 are windows in different states (blinds, curtains, dark, a lamp
// on...), 6..7 bare wall; each row is another take on the same. Painted in two layers at once:
// `col` the colour, `mask` R = takes the building's wall colour, G = glows when that window's lit.
// Local cell coordinates run 0..1 across and 0..1 UP the wall (canvas y down = up the wall: the
// texture's first row is the bottom of the floor).
import { WORLD } from '../../shared/world/worldSpec';

export const CELL = 64, COLS = 8, ROWS = 4;
/** Layers, in order: what each building style samples (facades.ts STYLE). */
export const LAYERS = ['brick', 'panel', 'glass', 'metal', 'house', 'store'] as const;

/** Wall areas are painted this grey and tinted by the building's colour in the shader. */
export const WALL_GREY = 128;

type Rgb = [number, number, number];
interface Painter { rect: (x0: number, y0: number, x1: number, y1: number, rgb: Rgb, wall?: number, glow?: number) => void; rng: () => number }

/** Paints every layer; returns one colour and one mask canvas per layer. */
export function paintFacades(): { col: HTMLCanvasElement; mask: HTMLCanvasElement }[] {
  return LAYERS.map((name, li) => {
    const col = canvas(), mask = canvas();
    const c = col.getContext('2d')!, m = mask.getContext('2d')!;
    let seed = 9137 + li * 7919;
    const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let row = 0; row < ROWS; row++) {
      for (let k = 0; k < COLS; k++) {
        const ox = k * CELL, oy = row * CELL;
        const p: Painter = {
          rng,
          rect: (x0, y0, x1, y1, rgb, wall = 0, glow = 0) => {
            const px = ox + x0 * CELL, py = oy + y0 * CELL, w = (x1 - x0) * CELL, h = (y1 - y0) * CELL;
            c.fillStyle = `rgb(${rgb.map((v) => Math.round(Math.max(0, Math.min(255, v)))).join(',')})`;
            c.fillRect(px, py, w, h);
            m.fillStyle = `rgb(${Math.round(wall * 255)},${Math.round(glow * 255)},0)`;
            m.fillRect(px, py, w, h);
          },
        };
        cell(name, k, row, p);
      }
    }
    return { col, mask };
  });
}

function canvas(): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = CELL * COLS; el.height = CELL * ROWS;
  return el;
}

const g = (v: number): Rgb => [v, v, v];

function cell(name: (typeof LAYERS)[number], k: number, row: number, p: Painter): void {
  const bare = k >= 6;
  const old = !WORLD.modern;
  switch (name) {
    case 'brick':
      if (old) clapboard(p); else bricks(p);
      if (!bare) pane(p, k, row, old ? sash : modernPane, 0.22, 0.78, 0.3, 0.84);
      else if (k === 7 && row % 2 === 0 && !old) acUnit(p);
      break;
    case 'panel':
      if (old) bricks(p); else panels(p);
      if (!bare) pane(p, k, row, old ? sash : modernPane, 0.14, 0.86, 0.3, 0.86);
      break;
    case 'glass':
      curtainWall(p, k, row, bare);
      break;
    case 'metal':
      if (old) planks(p); else corrugated(p);
      if (!bare && k < 3) pane(p, k, row, old ? sash : modernPane, 0.3, 0.7, 0.62, 0.82);
      break;
    case 'house':
      lapSiding(p);
      if (!bare) { pane(p, k, row, old ? sash : modernPane, 0.32, 0.68, 0.34, 0.8); shutters(p, row); }
      break;
    case 'store':
      storefront(p, k, row, old);
      break;
  }
}

// --- walls -------------------------------------------------------------------------------------

function bricks(p: Painter): void {
  p.rect(0, 0, 1, 1, g(WALL_GREY + 14), 1);
  const bh = 1 / 16, bw = 1 / 8;
  for (let r = 0; r < 16; r++) {
    const off = r % 2 ? bw / 2 : 0;
    for (let x = -off; x < 1; x += bw) {
      const v = WALL_GREY - 6 + p.rng() * 18;
      p.rect(Math.max(0, x + 0.006), r * bh + 0.008, Math.min(1, x + bw - 0.006), (r + 1) * bh - 0.004, g(v), 1);
    }
  }
}

function panels(p: Painter): void {
  p.rect(0, 0, 1, 1, g(WALL_GREY + 4 + p.rng() * 8), 1);
  p.rect(0, 0, 1, 0.025, g(WALL_GREY - 26), 1);
  p.rect(0.495, 0, 0.505, 1, g(WALL_GREY - 18), 1);
  p.rect(0, 0.5, 1, 0.51, g(WALL_GREY - 12), 1);
}

function corrugated(p: Painter): void {
  for (let i = 0; i < 16; i++) p.rect(i / 16, 0, (i + 0.5) / 16, 1, g(WALL_GREY + 10), 1), p.rect((i + 0.5) / 16, 0, (i + 1) / 16, 1, g(WALL_GREY - 14), 1);
}

function lapSiding(p: Painter): void {
  for (let i = 0; i < 14; i++) p.rect(0, i / 14, 1, (i + 1) / 14, g(WALL_GREY + 8), 1), p.rect(0, i / 14, 1, i / 14 + 0.012, g(WALL_GREY - 30), 1);
}

function clapboard(p: Painter): void {
  for (let i = 0; i < 12; i++) {
    const v = WALL_GREY - 4 + p.rng() * 14;
    p.rect(0, i / 12, 1, (i + 1) / 12, g(v), 1);
    p.rect(0, i / 12, 1, i / 12 + 0.016, g(WALL_GREY - 34), 1);
  }
}

function planks(p: Painter): void {
  for (let i = 0; i < 10; i++) {
    p.rect(i / 10, 0, (i + 1) / 10, 1, g(WALL_GREY - 8 + p.rng() * 16), 1);
    p.rect(i / 10, 0, i / 10 + 0.012, 1, g(WALL_GREY - 40), 1);
  }
}

// --- windows -----------------------------------------------------------------------------------

type Glazing = (p: Painter, x0: number, y0: number, x1: number, y1: number, k: number, row: number) => void;

/** A window in its frame and on its sill; `glaze` fills the glass. */
function pane(p: Painter, k: number, row: number, glaze: Glazing, x0: number, x1: number, y0: number, y1: number): void {
  const t = 0.035;
  p.rect(x0 - 0.03, y0 - 0.05, x1 + 0.03, y0 - 0.01, g(WALL_GREY + 40), 1); // sill
  p.rect(x0, y0, x1, y1, g(WALL_GREY + 34), 1); // frame
  glaze(p, x0 + t, y0 + t, x1 - t, y1 - t, k, row);
}

/** Glass in a state: 0 plain, 1 blinds, 2 curtains, 3 dark room, 4 sky in it, 5 a lamp and a plant. */
const modernPane: Glazing = (p, x0, y0, x1, y1, k, row) => {
  const base: Rgb = [70 + row * 4, 84 + row * 3, 98];
  const sky: Rgb = [122, 140, 158];
  for (let i = 0; i < 8; i++) p.rect(x0, y0 + ((y1 - y0) * i) / 8, x1, y0 + ((y1 - y0) * (i + 1)) / 8, mix(base, sky, i / 10), 0, 1);
  if (k === 1) for (let i = 0; i < 6; i++) p.rect(x0, y1 - (y1 - y0) * (0.08 + i * 0.07), x1, y1 - (y1 - y0) * (0.04 + i * 0.07), [196, 192, 180], 0, 0.75);
  if (k === 2) { p.rect(x0, y0, x0 + (x1 - x0) * 0.22, y1, [168, 120, 96], 0, 0.6); p.rect(x1 - (x1 - x0) * 0.22, y0, x1, y1, [168, 120, 96], 0, 0.6); }
  if (k === 3) p.rect(x0, y0, x1, y1, [40, 46, 54], 0, 1);
  if (k === 4) p.rect(x0 + (x1 - x0) * 0.1, y0 + (y1 - y0) * 0.55, x0 + (x1 - x0) * 0.45, y1 - 0.02, [168, 186, 204], 0, 1);
  if (k === 5) p.rect(x0 + (x1 - x0) * 0.62, y0, x1 - (x1 - x0) * 0.1, y0 + (y1 - y0) * 0.35, [60, 92, 58], 0, 0.5);
  p.rect((x0 + x1) / 2 - 0.008, y0, (x0 + x1) / 2 + 0.008, y1, g(WALL_GREY + 34), 1); // centre mullion
};

/** Small-paned sash: a muntin cross, the room dim behind wavy glass. */
const sash: Glazing = (p, x0, y0, x1, y1, k) => {
  const dark: Rgb = k === 3 ? [26, 22, 18] : [44 + k * 3, 40 + k * 2, 34];
  p.rect(x0, y0, x1, y1, dark, 0, 1);
  if (k === 2) { p.rect(x0, y0, x0 + (x1 - x0) * 0.25, y1, [150, 118, 84], 0, 0.6); p.rect(x1 - (x1 - x0) * 0.25, y0, x1, y1, [150, 118, 84], 0, 0.6); }
  const t = 0.012, my = y0 + (y1 - y0) * 0.5;
  p.rect((x0 + x1) / 2 - t, y0, (x0 + x1) / 2 + t, y1, g(WALL_GREY - 50), 0.6);
  p.rect(x0, my - t, x1, my + t, g(WALL_GREY - 50), 0.6);
};

function shutters(p: Painter, row: number): void {
  const c: Rgb = row % 2 ? [58, 74, 62] : [70, 56, 48];
  p.rect(0.22, 0.34, 0.3, 0.8, c);
  p.rect(0.7, 0.34, 0.78, 0.8, c);
}

function acUnit(p: Painter): void {
  p.rect(0.4, 0.5, 0.62, 0.66, [176, 178, 176]);
  p.rect(0.42, 0.52, 0.6, 0.64, [140, 142, 140]);
}

/** A glass tower: floor-to-ceiling glass between thin mullions over a spandrel band. */
function curtainWall(p: Painter, k: number, row: number, bare: boolean): void {
  p.rect(0, 0, 1, 0.2, g(WALL_GREY + 6), 1); // spandrel, the building's colour
  if (bare) { p.rect(0, 0.2, 1, 1, g(WALL_GREY - 4), 1); return; }
  const tint: Rgb = [[64, 92, 112], [72, 98, 116], [58, 84, 104], [80, 104, 122]][row] as Rgb;
  for (let i = 0; i < 10; i++) p.rect(0, 0.2 + i * 0.08, 1, 0.28 + i * 0.08, mix(tint, [150, 172, 190], i / 14 + (k === 4 ? 0.2 : 0)), 0, k === 3 ? 0.4 : 1);
  if (k === 1) for (let i = 0; i < 5; i++) p.rect(0, 0.9 - i * 0.06, 1, 0.93 - i * 0.06, [190, 194, 192], 0, 0.7);
  for (const x of [0, 0.5, 1]) p.rect(x - 0.012, 0.2, x + 0.012, 1, g(WALL_GREY - 40), 1);
}

/** Ground floor shopfronts: a sign band, big glass, a kick plate, a door in some. */
function storefront(p: Painter, k: number, row: number, old: boolean): void {
  p.rect(0, 0, 1, 1, g(WALL_GREY), 1);
  const glass: Rgb = old ? [46, 40, 34] : [86, 108, 124];
  p.rect(0.06, 0.08, 0.94, 0.72, g(old ? WALL_GREY - 44 : WALL_GREY + 30), old ? 0.7 : 1); // frame
  p.rect(0.09, 0.14, 0.91, 0.69, glass, 0, 1);
  if (!old) p.rect(0.09, 0.5, 0.5, 0.69, mix(glass, [160, 180, 196], 0.5), 0, 1);
  if (old) for (const x of [0.36, 0.64]) p.rect(x - 0.01, 0.14, x + 0.01, 0.69, g(WALL_GREY - 50), 0.6);
  p.rect(0.09, 0.08, 0.91, 0.14, g(WALL_GREY - 30), 0.8); // kick plate
  if (k % 3 === 0) { p.rect(0.62, 0.04, 0.84, 0.69, old ? [70, 50, 34] : [52, 58, 64]); p.rect(0.8, 0.34, 0.82, 0.38, [200, 190, 150]); }
  const band: Rgb = [[150, 40, 36], [36, 80, 120], [40, 110, 70], [170, 130, 40]][(k + row) % 4] as Rgb;
  p.rect(0, 0.76, 1, 0.94, old ? g(WALL_GREY - 20) : band, old ? 1 : 0, old ? 0 : 0.5); // sign band
  if (!old && k < 6) p.rect(0.18 + (k % 3) * 0.05, 0.81, 0.7 - (k % 2) * 0.1, 0.89, [236, 232, 220], 0, 0.6); // lettering
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
  const u = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
}
