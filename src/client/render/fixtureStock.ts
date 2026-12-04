// What a room's fixtures hold, drawn on them (render/interiors.ts): goods faced up along a shop's
// shelves in runs of one product, bottles on the shelf behind a bar, books at home, pallets of boxes
// in a warehouse's racking, parts in a workshop's; the tops of counters, bars, desks, tables and beds
// come from render/fixtureTops.ts. Looks only: nothing here is solid. Per fixture from its own seed,
// so a room looks the same every time and to everyone.
import type { Rect } from '../../shared/math';
import { PROPERTIES, SERVICES } from '../../shared/packs';
import type { ShelfGoods } from '../../shared/packs/types';
import { Rng } from '../../shared/rng';
import type { Interior, Prop } from '../../shared/world/interiors';
import { WORLD } from '../../shared/world/worldSpec';
import { type Add, frameOf, type Frame, sideToward } from './fixtureFrame';
import { dressTop } from './fixtureTops';

type Goods = ShelfGoods;

/** What a generated layout's shelves hold (a shelf behind a bar holds bottles wherever it is). */
const SHELF: Partial<Record<Interior['layout'], Goods>> = {
  shop: 'groceries', kiosk: 'snacks', home: 'books', office: 'books', workshop: 'parts', precinct: 'books',
};
/** Packaging colours: what the eye reads down an aisle. */
const PALETTE: Record<Exclude<Goods, 'guns'>, string[]> = {
  groceries: ['#d8402f', '#f2c14e', '#2d6fb5', '#3f9a4a', '#ece4cc', '#e07a2f', '#7a3a8a', '#c9302c', '#f6f1e2', '#1f7a8c', '#e98fa6', '#6a4030', '#9ccf5a'],
  snacks: ['#e8352b', '#f7c62f', '#1d5fc4', '#f07c1f', '#3cae4a', '#8b2fb0', '#e6e6e6', '#1a1a1a', '#e2496f'],
  bottles: ['#8a5a1e', '#3d6b2e', '#cfe3e8', '#a8742a', '#5a2a1a', '#b8c8a0', '#d9b04a', '#2c4a3a'],
  books: ['#7a2a2a', '#2a4a6a', '#3a5a3a', '#c9b58a', '#5a3a5a', '#d9d2c4', '#2a2a2a', '#a8643a', '#4a6a7a'],
  parts: ['#c0392b', '#2d5f8a', '#e0a020', '#3a3a3e', '#8f969c', '#2a7a4a'],
  secondhand: ['#1c1c1e', '#3a3c40', '#8f969c', '#6b4a30', '#a8742a', '#c9a227', '#d5d7d9', '#7a2a2a', '#2f3e52'],
};
const WOOD_PALLET = '#a8865a', CARD = ['#b88a56', '#c49a64', '#a87a48', '#d4b07a'], WRAP = ['#e8ecee', '#d8dde0'];
const UPRIGHT = '#e06a1a', BEAM = '#2a5fa0';

const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const grow = (r: Rect, m: number): Rect => ({ x0: r.x0 - m, y0: r.y0 - m, x1: r.x1 + m, y1: r.y1 + m });
const seed = (r: Rect) => Math.floor(r.x0 * 73.1 + r.y0 * 31.7 + r.x1 * 7.3 + r.y1 * 3.1) & 0x7fffffff;

/** What a room's shelves hold: its place's pack says (`shelves`), else its layout's. */
export function goodsOf(layout: Interior['layout'], i?: Interior): Goods | undefined {
  const spec = i && !i.generic ? (i.property ? PROPERTIES[i.place.spec] : SERVICES[i.place.spec]) : undefined;
  return spec?.shelves ?? (WORLD.modern ? SHELF[layout] : undefined);
}

/** Everything on `props` in a room of `layout`: `room` is the floor they stand on. */
export function stockRoom(layout: Interior['layout'], room: Rect, props: Prop[], add: Add, i?: Interior): void {
  const bars = props.filter((p) => p.kind === 'bar');
  const own = goodsOf(layout, i);
  // A bar with nothing behind it gets its back-bar on the wall there: bottles to the ceiling.
  for (const b of bars) {
    if (props.some((p) => p.kind === 'shelf' && overlaps(grow(b.rect, 2.4), p.rect))) continue;
    const back = backBar(b, room, i);
    if (!back) continue;
    add(back.rect, 0, back.h, '#2a1a14');
    shelf(back, frameOf(back, room), 'bottles', new Rng(seed(back.rect)), add);
  }
  for (const p of props) {
    const rng = new Rng(seed(p.rect));
    if (p.kind === 'shelf') {
      const behindBar = bars.some((b) => overlaps(grow(b.rect, 2.4), p.rect));
      const goods = behindBar ? 'bottles' : own;
      if (goods === 'guns') guns(p, frameOf(p, room), rng, add);
      else if (goods) shelf(p, frameOf(p, room), goods, rng, add);
      else if (p.h <= 1.1 && (layout === 'home' || layout === 'flats')) tvStand(p, frameOf(p, room), add);
    } else if (p.kind === 'rack') rack(p, frameOf(p, room), layout === 'workshop' ? 'parts' : 'pallets', rng, add);
    else dressTop(layout, room, p, props, rng, add, i);
  }
}

/** The back-bar a bar's staff turn to: against the wall on the far side from its customers, when
 *  that wall is a step or two behind it. */
function backBar(b: Prop, room: Rect, i?: Interior): Prop | undefined {
  const r = b.rect, cx = i ? i.counter.x : (room.x0 + room.x1) / 2, cy = i ? i.counter.y : (room.y0 + room.y1) / 2;
  const s = sideToward(b, cx, cy), D = 0.4;
  const rect: Rect | undefined = s.x < 0 ? (room.x1 - r.x1 > 0.8 && room.x1 - r.x1 <= 2.6 ? { x0: room.x1 - D, x1: room.x1, y0: r.y0, y1: r.y1 } : undefined)
    : s.x > 0 ? (r.x0 - room.x0 > 0.8 && r.x0 - room.x0 <= 2.6 ? { x0: room.x0, x1: room.x0 + D, y0: r.y0, y1: r.y1 } : undefined)
    : s.y < 0 ? (room.y1 - r.y1 > 0.8 && room.y1 - r.y1 <= 2.6 ? { x0: r.x0, x1: r.x1, y0: room.y1 - D, y1: room.y1 } : undefined)
    : r.y0 - room.y0 > 0.8 && r.y0 - room.y0 <= 2.6 ? { x0: r.x0, x1: r.x1, y0: room.y0, y1: room.y0 + D } : undefined;
  return rect && { kind: 'shelf', rect, h: 1.9 };
}

/** Facings in runs of one product, a strip of price tags along each face, the uprights at its ends. */
function shelf(p: Prop, f: Frame, goods: Exclude<Goods, 'guns'>, rng: Rng, add: Add): void {
  const top = p.h, pal = PALETTE[goods];
  // End uprights a touch proud of the top, and the price rail along each working face.
  add(f.at(0, 0.05, 0, f.D), top, 0.04, '#5d6166');
  add(f.at(f.L - 0.05, f.L, 0, f.D), top, 0.04, '#5d6166');
  const rows: [number, number][] = f.walled || f.D < 0.6 ? [[0.04, f.D - 0.04]] : [[0.04, f.D / 2 - 0.03], [f.D / 2 + 0.03, f.D - 0.04]];
  for (const [v0, v1] of rows) {
    if (goods !== 'books' && goods !== 'bottles') add(f.at(0.05, f.L - 0.05, v0 === 0.04 ? -0.025 : f.D - 0.005, v0 === 0.04 ? 0.005 : f.D + 0.025), top - 0.09, 0.07, '#f4f1e6');
    let u = 0.07;
    while (u < f.L - 0.12) {
      // One of each in a pawn shop; runs of one product elsewhere.
      const color = rng.pick(pal), run = goods === 'secondhand' ? 1 : goods === 'books' ? rng.int(2, 6) : rng.int(2, 5);
      const w = goods === 'bottles' ? 0.09 : goods === 'books' ? rng.range(0.035, 0.07) : goods === 'parts' || goods === 'secondhand' ? rng.range(0.2, 0.45) : rng.range(0.12, 0.26);
      const h = goods === 'bottles' ? rng.range(0.24, 0.34) : goods === 'books' ? rng.range(0.18, 0.27) : rng.range(0.1, 0.3);
      const deep = goods === 'bottles' ? 0.09 : (v1 - v0) * rng.range(0.7, 0.95);
      for (let k = 0; k < run && u + w < f.L - 0.06; k++) {
        if (goods === 'bottles' && rng.chance(0.15)) { u += w + 0.04; continue; }
        const c = goods === 'books' && k % 2 ? rng.pick(pal) : color;
        add(f.at(u, u + w, v0 === 0.04 ? v0 : v1 - deep, v0 === 0.04 ? v0 + deep : v1), top, h * (goods === 'books' ? rng.range(0.85, 1) : 1), c);
        u += w + (goods === 'bottles' ? 0.04 : goods === 'books' ? 0.004 : 0.02);
      }
      if (goods !== 'books') u += rng.range(0.02, 0.08);
      else if (rng.chance(0.18)) u += rng.range(0.15, 0.35); // a gap, a book lying down
    }
  }
}

/** A gun shop's: long guns racked side by side on a wall's pegboard, butts to the wall; a case out on
 *  the floor shows handguns on dark felt inside a steel rim. */
function guns(p: Prop, f: Frame, rng: Rng, add: Add): void {
  const top = p.h;
  if (f.walled) {
    add(f.at(0, f.L, 0, f.D), top, 0.01, '#4a4238');
    for (let u = 0.1; u < f.L - 0.1; u += 0.15) {
      if (rng.chance(0.12)) continue;
      const stock = rng.chance(0.5) ? '#6b4a30' : '#202124', y = top + 0.01;
      add(f.at(u, u + 0.07, f.D - 0.27, f.D - 0.03), y, 0.06, stock);
      add(f.at(u + 0.01, u + 0.06, f.D * 0.3, f.D - 0.27), y, 0.05, '#2a2b2d');
      add(f.at(u + 0.02, u + 0.05, 0.03, f.D * 0.3), y, 0.03, '#4a4d52');
    }
    return;
  }
  add(f.at(0, f.L, 0, f.D), top, 0.03, '#d0d4d8');
  add(f.at(0.05, f.L - 0.05, 0.05, f.D - 0.05), top + 0.03, 0.005, '#2a2420');
  const rows = f.D >= 0.6 ? [0.1, f.D / 2 + 0.05] : [0.1];
  for (const v of rows) for (let u = 0.15; u + 0.24 < f.L - 0.1; u += 0.34) {
    if (rng.chance(0.15)) continue;
    const c = rng.pick(['#1e1f21', '#2c2d30', '#8a8f96', '#3a3020']), y = top + 0.035;
    add(f.at(u, u + 0.22, v, v + 0.05), y, 0.03, c);
    add(f.at(u + 0.15, u + 0.21, v + 0.05, v + 0.14), y, 0.03, c);
  }
}

/** Pallet racking: orange uprights at every bay, blue beams down both faces, a pallet or two in most
 *  bays (boxes in brown card, some shrink-wrapped, a few drums); a workshop's racks hold parts bins. */
function rack(p: Prop, f: Frame, what: 'pallets' | 'parts', rng: Rng, add: Add): void {
  const top = p.h, bay = 2.7, n = Math.max(1, Math.round(f.L / bay)), b = f.L / n;
  add(f.at(0, f.L, 0, f.D), top, 0.01, '#3b3d40'); // the empty deck shows dark
  for (let k = 0; k <= n; k++) {
    const u = Math.min(f.L - 0.08, k * b);
    add(f.at(u, u + 0.08, 0, 0.08), top, 0.08, UPRIGHT);
    add(f.at(u, u + 0.08, f.D - 0.08, f.D), top, 0.08, UPRIGHT);
  }
  add(f.at(0, f.L, 0, 0.05), top, 0.05, BEAM);
  add(f.at(0, f.L, f.D - 0.05, f.D), top, 0.05, BEAM);
  for (let k = 0; k < n; k++) {
    const u0 = k * b + 0.12, u1 = (k + 1) * b - 0.12, slots = u1 - u0 > 2.2 ? 2 : 1, w = (u1 - u0) / slots;
    for (let s = 0; s < slots; s++) {
      if (rng.chance(what === 'pallets' ? 0.14 : 0.2)) continue;
      const a0 = u0 + s * w + 0.04, a1 = a0 + w - 0.08;
      if (what === 'parts') { bins(f, a0, a1, top, rng, add); continue; }
      add(f.at(a0, a1, 0.08, f.D - 0.08), top, 0.12, WOOD_PALLET);
      const load = rng.next();
      if (load < 0.2) {
        for (const [x0, x1] of [[a0 + 0.05, (a0 + a1) / 2 - 0.02], [(a0 + a1) / 2 + 0.02, a1 - 0.05]]) add(f.at(x0, x1, 0.12, f.D - 0.12), top + 0.12, 0.85, '#2d5f8a');
      } else if (load < 0.45) add(f.at(a0 + 0.04, a1 - 0.04, 0.1, f.D - 0.1), top + 0.12, rng.range(0.7, 1.1), rng.pick(WRAP));
      else boxes(f, a0, a1, top + 0.12, rng, add);
    }
  }
}

/** Cartons stacked on a pallet: a grid of boxes, uneven heights, one colour of card per pallet. */
function boxes(f: Frame, a0: number, a1: number, y: number, rng: Rng, add: Add): void {
  const card = rng.pick(CARD), cols = rng.int(2, 3), rows = 2, w = (a1 - a0) / cols, d = (f.D - 0.2) / rows;
  const h = rng.range(0.45, 0.9);
  for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
    if (rng.chance(0.08)) continue;
    add(f.at(a0 + c * w + 0.02, a0 + (c + 1) * w - 0.02, 0.1 + r * d + 0.02, 0.1 + (r + 1) * d - 0.02), y, h * rng.range(0.8, 1), card);
  }
}

/** A workshop's parts bins: a row of coloured tubs. */
function bins(f: Frame, a0: number, a1: number, y: number, rng: Rng, add: Add): void {
  const n = Math.max(1, Math.floor((a1 - a0) / 0.42));
  const w = (a1 - a0) / n;
  for (let k = 0; k < n; k++) add(f.at(a0 + k * w + 0.03, a0 + (k + 1) * w - 0.03, 0.08, f.D - 0.08), y, rng.range(0.18, 0.3), rng.pick(PALETTE.parts));
}

/** A home's low unit: the television on it, its screen toward the room. */
function tvStand(p: Prop, f: Frame, add: Add): void {
  const w = Math.min(1.1, f.L * 0.8), u0 = (f.L - w) / 2;
  add(f.at(u0, u0 + w, f.D - 0.12, f.D - 0.04), p.h, 0.62, '#151517');
  add(f.at(u0 + w / 2 - 0.15, u0 + w / 2 + 0.15, f.D - 0.25, f.D - 0.05), p.h, 0.03, '#2a2a2c');
}
