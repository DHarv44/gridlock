// Shop shelving as it's built (render/fixtureStock.ts dresses each room with it). A gondola steps
// in tier by tier from a wide base deck to a narrow top, goods faced up on every tier in runs of one
// product with a price strip along each edge, so from above you see the shelf's whole front.
// Against a wall it steps back to the wall; out on the floor it's two-sided round a spine. Also: a
// gun shop's long-gun racks and glass cases, and drinks fridges with lit glass doors.
import type { ShelfGoods } from '../../shared/packs/types';
import type { Rng } from '../../shared/rng';
import type { Prop } from '../../shared/world/interiors';
import type { Add, Frame } from './fixtureFrame';

export type Goods = Exclude<ShelfGoods, 'guns'>;

/** Packaging colours: what the eye reads down an aisle. */
const PALETTE: Record<Goods, string[]> = {
  groceries: ['#d8402f', '#f2c14e', '#2d6fb5', '#3f9a4a', '#ece4cc', '#e07a2f', '#7a3a8a', '#c9302c', '#f6f1e2', '#1f7a8c', '#e98fa6', '#6a4030', '#9ccf5a'],
  snacks: ['#e8352b', '#f7c62f', '#1d5fc4', '#f07c1f', '#3cae4a', '#8b2fb0', '#e6e6e6', '#1a1a1a', '#e2496f'],
  bottles: ['#8a5a1e', '#3d6b2e', '#cfe3e8', '#a8742a', '#5a2a1a', '#b8c8a0', '#d9b04a', '#2c4a3a'],
  books: ['#7a2a2a', '#2a4a6a', '#3a5a3a', '#c9b58a', '#5a3a5a', '#d9d2c4', '#2a2a2a', '#a8643a', '#4a6a7a'],
  parts: ['#c0392b', '#2d5f8a', '#e0a020', '#3a3a3e', '#8f969c', '#2a7a4a'],
  secondhand: ['#1c1c1e', '#3a3c40', '#8f969c', '#6b4a30', '#a8742a', '#c9a227', '#d5d7d9', '#7a2a2a', '#2f3e52'],
};
const BODY: Record<Goods, string> = {
  groceries: '#aab0b6', snacks: '#aab0b6', bottles: '#2a1a14', books: '#6b4a30', parts: '#5d6166', secondhand: '#7a6a58',
};

/** The tiers, bottom up: how high each one's top is and how much of the depth it takes. */
function tiers(h: number): { top: number; frac: number }[] {
  return h >= 1.2 ? [{ top: 0.12, frac: 1 }, { top: 0.52, frac: 0.82 }, { top: 0.95, frac: 0.64 }, { top: h, frac: 0.46 }] : [{ top: h, frac: 1 }];
}

/** Whether a shelf of these goods is drawn as stepped tiers here (else as a block with goods on top). */
export const stepped = (p: Prop, f: Frame, goods: Goods): boolean => goods !== 'books' && p.h >= 1.2 && f.D >= 0.38;

/** A shelf and what's on it. `stepped` ones draw their own body; the rest sit on the plain block. */
export function shelf(p: Prop, f: Frame, goods: Goods, rng: Rng, add: Add): void {
  const T = stepped(p, f, goods) ? tiers(p.h) : [{ top: p.h, frac: 1 }];
  const two = !f.walled && f.D >= 0.6, D = f.D, body = p.color ?? BODY[goods];
  // Where a tier's box spans (v from the front), and the bands of each tier left showing.
  const span = (frac: number): [number, number] => (two ? [(D * (1 - frac)) / 2, D - (D * (1 - frac)) / 2] : [D * (1 - frac), D]);
  if (T.length > 1) {
    T.forEach((t, k) => { const [v0, v1] = span(t.frac); add(f.at(0, f.L, v0, v1), 0, t.top, k === 0 ? '#4a4e54' : body); });
    add(f.at(0, 0.04, 0, D), 0, p.h + 0.05, '#4a4e54');
    add(f.at(f.L - 0.04, f.L, 0, D), 0, p.h + 0.05, '#4a4e54');
  }
  T.forEach((t, k) => {
    const [o0] = span(t.frac), next = T[k + 1], [n0] = next ? span(next.frac) : [two ? D / 2 : D];
    // The band in front (and, two-sided, its mirror at the back).
    const bands: [number, number, 'front' | 'back'][] = [[o0, n0, 'front']];
    if (two) bands.push([D - n0, D - o0, 'back']);
    for (const [v0, v1, side] of bands) {
      if (v1 - v0 < 0.06) continue;
      const edge = side === 'front' ? v0 : v1;
      if (T.length > 1 && goods !== 'bottles') add(f.at(0.04, f.L - 0.04, edge - 0.012, edge + 0.012), t.top - 0.05, 0.05, '#f4f1e6');
      facings(f, v0, v1, side, t.top, k === T.length - 1 ? 0.3 : 0.22, goods, rng, add);
    }
  });
}

/** Goods faced along one band, in runs of one product (one of each in a pawn shop). */
function facings(f: Frame, v0: number, v1: number, side: 'front' | 'back', y: number, tall: number, goods: Goods, rng: Rng, add: Add): void {
  const pal = PALETTE[goods];
  let u = 0.07;
  while (u < f.L - 0.12) {
    const was = u;
    const color = rng.pick(pal), run = goods === 'secondhand' ? 1 : goods === 'books' ? rng.int(2, 6) : rng.int(2, 5);
    const w = goods === 'bottles' ? 0.09 : goods === 'books' ? rng.range(0.035, 0.07) : goods === 'parts' || goods === 'secondhand' ? rng.range(0.2, 0.45) : rng.range(0.12, 0.26);
    const h = goods === 'bottles' ? rng.range(0.24, 0.34) : goods === 'books' ? rng.range(0.18, 0.27) : rng.range(0.4, 1) * tall;
    const deep = goods === 'bottles' ? Math.min(0.09, v1 - v0) : (v1 - v0) * rng.range(0.7, 0.95);
    for (let k = 0; k < run && u + w < f.L - 0.06; k++) {
      if (goods === 'bottles' && rng.chance(0.15)) { u += w + 0.04; continue; }
      const c = goods === 'books' && k % 2 ? rng.pick(pal) : color;
      add(f.at(u, u + w, side === 'front' ? v0 : v1 - deep, side === 'front' ? v0 + deep : v1), y, h * (goods === 'books' ? rng.range(0.85, 1) : 1), c);
      u += w + (goods === 'bottles' ? 0.04 : goods === 'books' ? 0.004 : 0.02);
    }
    if (goods !== 'books') u += rng.range(0.02, 0.08);
    else if (rng.chance(0.18)) u += rng.range(0.15, 0.35); // a gap, a book lying down
    if (u === was) break; // the last piece didn't fit
  }
}

/** A gun shop's wall rack: long guns side by side on pegboard, butts to the wall. */
export function gunRack(p: Prop, f: Frame, rng: Rng, add: Add): void {
  const top = p.h;
  add(f.at(0, f.L, 0, f.D), top, 0.01, '#4a4238');
  for (let u = 0.1; u < f.L - 0.1; u += 0.15) {
    if (rng.chance(0.12)) continue;
    const stock = rng.chance(0.5) ? '#6b4a30' : '#202124', y = top + 0.01;
    add(f.at(u, u + 0.07, f.D - 0.27, f.D - 0.03), y, 0.06, stock);
    add(f.at(u + 0.01, u + 0.06, f.D * 0.3, f.D - 0.27), y, 0.05, '#2a2b2d');
    add(f.at(u + 0.02, u + 0.05, 0.03, f.D * 0.3), y, 0.03, '#4a4d52');
  }
}

/** A glass display case's top: a steel rim, dark felt, handguns laid out in rows. */
export function gunCase(f: Frame, top: number, rng: Rng, add: Add, from = 0, to = f.L): void {
  add(f.at(from, to, 0, f.D), top, 0.03, '#d0d4d8');
  add(f.at(from + 0.05, to - 0.05, 0.05, f.D - 0.05), top + 0.03, 0.005, '#8a7a62'); // lit felt under the glass
  const rows = f.D >= 0.6 ? [0.1, f.D / 2 + 0.05] : [0.1];
  for (const v of rows) for (let u = from + 0.15; u + 0.24 < to - 0.1; u += 0.34) {
    if (rng.chance(0.15)) continue;
    const c = rng.pick(['#1e1f21', '#2c2d30', '#8a8f96', '#3a3020']), y = top + 0.035;
    add(f.at(u, u + 0.22, v, v + 0.05), y, 0.03, c);
    add(f.at(u + 0.15, u + 0.21, v + 0.05, v + 0.14), y, 0.03, c);
  }
}

/** A run of drinks fridges: dark cabinets, lit glass doors with a mullion between each, the sign
 *  strip along the top. */
export function fridges(p: Prop, f: Frame, add: Add): void {
  const h = p.h;
  add(f.at(0, f.L, 0, f.D), 0, h, '#2a2d31');
  add(f.at(0, f.L, 0.06, f.D), h, 0.02, '#3a3e44');
  add(f.at(0.03, f.L - 0.03, -0.02, 0.02), 0.12, h - 0.4, '#a8d8ea');
  for (let u = 0; u <= f.L + 0.01; u += Math.max(0.6, f.L / Math.max(1, Math.round(f.L / 0.75)))) {
    const a = Math.min(f.L - 0.03, Math.max(0, u - 0.02));
    add(f.at(a, a + 0.04, -0.03, 0.03), 0.12, h - 0.4, '#1c1e21');
  }
  add(f.at(0, f.L, -0.03, 0.06), h - 0.26, 0.24, '#f2f6f8');
}
