// The generated farmhouse (render/rural/), built the way art/farmhouse.py builds the model: a frame
// house on a footing, clapboard with white corner boards and trim, sash windows, a pitched shingle
// or metal roof with a chimney, and a porch. Each farm's is its own: the style (two full stories, a
// story and a half with dormers, or a one-story ranch), the porch (across the front, wrapped around a
// side, half the front, or just a stoop under a hood), and the siding, trim, shutters, door, roof
// and footing colors come from the farm's seeded Rng. Fits the footprint it's given: L along the
// road (Y), D deep (X), front +X toward the road.
import type { Rng } from '../../../shared/rng';
import { C, door, type Face, gableRoof, shadeHex, spread, steps, window } from './parts';
import { Shapes } from './shapes';

const SIDING = ['#ebe7dc', '#ebe7dc', '#e6dcc0', '#e9dca0', '#b9c6cc', '#a9b49a', '#d6d3cc', '#c9b49a', '#8c3a2e'];
const SHUTTERS = ['#7a2f28', '#2f4a37', '#26292d', '#34465e', '#5b4636'];
const DOORS = ['#7a2f28', '#2f4a37', '#26292d', '#34465e', '#ecebe6', '#8f7a5e'];
const ROOFS = ['#5e5853', '#5e5853', '#4a3c33', '#3f4a55', '#7d8285', '#6b2c25', '#355040'];
const FOOTINGS = [C.stone, C.stone, C.brick, C.block];
type Style = 'two' | 'half' | 'ranch';
type Porch = 'full' | 'wrap' | 'half' | 'stoop';

const pick = <T>(rng: Rng, a: readonly T[]): T => a[Math.floor(rng.next() * a.length)];

/** `front`: m of D in front of the walls (the porch's; the house is a city building only to its
 *  front wall, world/farms.ts). */
export function farmhouse(L: number, D: number, front: number, rng: Rng): Shapes {
  const s = new Shapes();
  const style = pick<Style>(rng, ['two', 'two', 'half', 'half', 'ranch']);
  const porch = pick<Porch>(rng, ['full', 'full', 'wrap', 'half', 'stoop']);
  const siding = pick(rng, SIDING), roof = pick(rng, ROOFS), foot = pick(rng, FOOTINGS);
  const trim = siding === SIDING[0] && rng.chance(0.3) ? '#2f3a33' : C.trim;
  const shutter = rng.chance(0.65) ? pick(rng, SHUTTERS) : undefined, doorColor = pick(rng, DOORS);
  const floor = rng.chance(0.6) ? C.porch : C.wood;
  // The walls stand on the city building's edges (its walk-in walls are there too); a wraparound
  // porch reaches out past the footprint's end onto the lawn.
  const pd = Math.max(front, 1.2);
  const hy = L / 2;
  const X0 = -D / 2, X1 = D / 2 - pd, cx = (X0 + X1) / 2, half = (X1 - X0) / 2;
  const FOOT = 0.5;
  const EAVE = style === 'two' ? 5.3 : style === 'half' ? 3.5 : 3.2;
  const RIDGE = EAVE + half * (style === 'two' ? 0.55 : style === 'half' ? 0.95 : 0.42);
  const lit = () => rng.chance(0.28);

  // The shell: footing, clapboard, corner boards, the belt between floors and the frieze.
  s.box(X0 - 0.05, X1 + 0.05, -hy - 0.05, hy + 0.05, 0, FOOT, foot);
  s.box(X0, X1, -hy, hy, FOOT, EAVE, siding);
  for (const x of [X0, X1]) for (const y of [-hy, hy]) s.box(x - 0.08, x + 0.08, y - 0.08, y + 0.08, FOOT, EAVE, trim);
  for (const x of [X0, X1]) {
    if (style === 'two') s.box(x - 0.04, x + 0.04, -hy, hy, 2.84, 2.96, trim);
    s.box(x - 0.04, x + 0.04, -hy, hy, EAVE - 0.28, EAVE, trim);
  }
  gableRoof(s, X0, X1, -hy, hy, EAVE, RIDGE, roof, siding);

  // Windows: rows on the front and back, the ends; the door in the middle of the front, where the
  // walk-in's doorway is (world/interiors.ts).
  const doorU = 0;
  const rows: [number, number][] = style === 'two' ? [[1.1, 2.55], [3.45, 4.75]] : style === 'ranch' ? [[1.15, 2.4]] : [[1.1, 2.55]];
  rows.forEach(([z0, z1], i) => {
    for (const u of spread(-hy + 0.5, hy - 0.5, style === 'ranch' ? 2.4 : 2.1, i === 0 ? [[doorU - 1.1, doorU + 1.1]] : [])) window(s, '+x', X1, u, z0, z1, 0.92, lit(), shutter);
    for (const u of spread(-hy + 0.5, hy - 0.5, 2.8, i === 0 ? [[-1.6, -0.2]] : [])) window(s, '-x', X0, u, z0, z1, 0.92, lit());
    for (const face of ['+y', '-y'] as Face[]) for (const u of spread(X0 + 0.6, X1 - 0.6, 2.7)) window(s, face, face === '+y' ? hy : -hy, u, z0, z1, 0.92, i === 0 && lit());
  });
  // The attic: a small window in each gable; a story and a half lives up there, so a bigger one.
  for (const face of ['+y', '-y'] as Face[]) {
    const plane = face === '+y' ? hy : -hy;
    if (style === 'half') window(s, face, plane, cx, EAVE + 0.3, EAVE + 1.6, 0.9, lit());
    else if (RIDGE - EAVE > 1.5) window(s, face, plane, cx, EAVE + 0.35, EAVE + 1.05, 0.55, false);
  }
  if (style === 'half') {
    // Dormers on the front slope, each a little gable with a window.
    const xd0 = cx + 0.2, xd1 = X1 - 0.55, zt = EAVE + 1.55;
    for (const u of [-hy * 0.45, hy * 0.45]) {
      s.box(xd0, xd1, u - 0.8, u + 0.8, EAVE - 0.2, zt, siding);
      s.prism([[u - 1.0, zt], [u, zt + 0.75], [u + 1.0, zt]], xd0, xd1 + 0.25, roof, 'roof', 'x');
      window(s, '+x', xd1, u, EAVE + 0.15, zt - 0.2, 0.75, lit());
    }
  }
  door(s, '+x', X1, doorU, FOOT, doorColor);
  door(s, '-x', X0, -0.9, FOOT, shadeHex(doorColor, 0.85));
  s.box(X0 - 0.5, X0, -1.6, -0.2, 0, FOOT - 0.02, foot);

  // The chimney: up the outside of an end wall, or through the ridge.
  if (rng.chance(0.5)) {
    const y = rng.chance(0.5) ? -hy : hy, sg = y < 0 ? -1 : 1;
    s.box(cx - 0.55, cx + 0.55, Math.min(y, y + sg * 0.6), Math.max(y, y + sg * 0.6), 0, RIDGE + 0.7, C.brick);
    s.box(cx - 0.62, cx + 0.62, Math.min(y - sg * 0.07, y + sg * 0.67), Math.max(y - sg * 0.07, y + sg * 0.67), RIDGE + 0.7, RIDGE + 0.85, C.stone);
  } else {
    const y = hy * rng.range(-0.6, 0.6);
    s.box(cx - 0.4, cx + 0.4, y - 0.35, y + 0.35, EAVE, RIDGE + 0.6, C.brick);
    s.box(cx - 0.47, cx + 0.47, y - 0.42, y + 0.42, RIDGE + 0.6, RIDGE + 0.75, C.stone);
  }

  // The porch.
  if (porch === 'stoop') {
    s.box(X1, X1 + 0.9, doorU - 0.9, doorU + 0.9, 0, FOOT, foot);
    steps(s, '+x', X1 + 0.9, doorU, FOOT, 2, 1.4, foot);
    s.prism([[doorU - 1.0, 2.75], [doorU, 3.3], [doorU + 1.0, 2.75]], X1, X1 + 1.1, roof, 'roof', 'x');
    for (const d of [-0.85, 0.85]) s.box(X1 + 0.85, X1 + 1.0, doorU + d - 0.07, doorU + d + 0.07, FOOT, 2.75, trim);
  } else {
    const [p0, p1] = porch === 'half' ? [doorU - 2.8, doorU + 2.8] : [-hy, hy];
    porchRun(s, X1, X1 + pd - 0.1, p0, p1, FOOT, floor, trim, roof, doorU, '+x', EAVE);
    if (porch === 'wrap') porchRun(s, X0 + 1.2, X1 + pd - 0.1, hy, hy + pd - 0.1, FOOT, floor, trim, roof, NaN, '+y', EAVE);
    steps(s, '+x', X1 + pd - 0.1, doorU, FOOT, 2, 1.7, floor);
  }
  return s;
}

/** A porch floor x0..x1 by y0..y1 against the wall on `side`'s far side, posts on its open edge,
 *  rails between them (a gap at `gapU` for the steps), a shed roof sloping away from the house. */
function porchRun(s: Shapes, x0: number, x1: number, y0: number, y1: number, foot: number, floor: string, trim: string, roof: string, gapU: number, side: '+x' | '+y', eave: number): void {
  s.box(x0, x1, y0, y1, 0, foot, floor);
  // Its roof meets the wall under the house's eave (a ranch's is low).
  const top = Math.min(3.35, eave - 0.15), low = top - 0.4;
  if (side === '+x') {
    const posts = [y0 + 0.15, ...spread(y0, y1, 2.6).slice(1, -1), y1 - 0.15].filter((u) => isNaN(gapU) || Math.abs(u - gapU) > 0.9);
    if (!isNaN(gapU)) posts.push(gapU - 0.9, gapU + 0.9);
    posts.sort((a, b) => a - b);
    for (const u of posts) s.box(x1 - 0.25, x1 - 0.05, u - 0.1, u + 0.1, foot, low, trim);
    for (let i = 0; i + 1 < posts.length; i++) {
      if (!isNaN(gapU) && posts[i] < gapU && posts[i + 1] > gapU) continue;
      for (const z of [foot + 0.12, foot + 0.9]) s.box(x1 - 0.2, x1 - 0.1, posts[i], posts[i + 1], z, z + 0.07, trim);
    }
    s.prism([[x0, top], [x1 + 0.3, low], [x1 + 0.3, low + 0.12], [x0, top + 0.12]], y0 - 0.25, y1 + 0.25, roof, 'roof');
    s.box(x1 - 0.3, x1 + 0.3, y0 - 0.25, y1 + 0.25, low - 0.2, low, trim, 'roof');
  } else {
    const posts = [x0 + 0.15, ...spread(x0, x1, 2.6).slice(1, -1), x1 - 0.15];
    for (const u of posts) s.box(u - 0.1, u + 0.1, y1 - 0.25, y1 - 0.05, foot, low, trim);
    for (let i = 0; i + 1 < posts.length; i++) for (const z of [foot + 0.12, foot + 0.9]) s.box(posts[i], posts[i + 1], y1 - 0.2, y1 - 0.1, z, z + 0.07, trim);
    s.prism([[y0, top], [y1 + 0.3, low], [y1 + 0.3, low + 0.12], [y0, top + 0.12]], x0 - 0.25, x1, roof, 'roof', 'x');
    s.box(x0 - 0.25, x1, y1 - 0.3, y1 + 0.3, low - 0.2, low, trim, 'roof');
  }
}
