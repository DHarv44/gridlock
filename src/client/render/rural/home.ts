// Two small places, generated (render/rural/):
//   shack         the salvage yard's office (world/junkyard.ts), after art/junk_yard.py: a rusty
//                 corrugated shed under a low shed roof, the SALVAGE board on the road side; on the
//                 yard side (-X, where the game's window is) the service window under its awning
//                 with a counter, the door and a bulb; a window AC, tires stacked at one end, drums
//                 at the other
//   childrensHome Bayhaven's children's home (docs/ARTIST-3.md, docs/SANTA.md): a tired old brick
//                 building of three floors, sash windows (a few boarded), stone belts and a cornice, a
//                 fire escape down one end, water stains under the roof; on the flat roof a blue tarp
//                 held down with bricks and buckets catching the leaks; the front steps and door under
//                 the Swiftbox Futures banner; behind, its yard in chain link with an old swing set,
//                 and in December a Christmas tree of stacked shipping boxes there (`december`)
// L along the front (Y), D deep (X), the front +X.
import type { Rng } from '../../../shared/rng';
import { C, door, type Face, shadeHex, slab, spread, steps, window } from './parts';
import { Shapes } from './shapes';
import type { Sign } from './signs';

const RUST = '#77492e', TIN = '#948c80';

export function shack(L: number, D: number, h: number, rng: Rng): { s: Shapes; signs: Sign[] } {
  const s = new Shapes(), hw = D / 2, hl = L / 2, back = h - 0.5;
  s.box(-hw, hw, -hl, hl, 0, back, TIN);
  // The corrugations, rust coming through in patches.
  for (const [face, plane, a, b] of [['+x', hw, -hl, hl], ['-x', -hw, -hl, hl], ['+y', hl, -hw, hw], ['-y', -hl, -hw, hw]] as [Face, number, number, number][]) {
    for (let u = a + 0.2; u < b; u += 0.4) slab(s, face, plane, u - 0.05, u + 0.05, 0, 0.03, 0.05, back - 0.05, rng.chance(0.3) ? RUST : shadeHex(TIN, 0.9));
  }
  // The shed roof, high at the road and falling to the yard, overhanging.
  s.prism([[hw + 0.4, h + 0.12], [hw + 0.4, h], [-hw - 0.5, back - 0.12], [-hw - 0.5, back]], -hl - 0.3, hl + 0.3, RUST, 'roof');
  s.prism([[hw, h], [hw, back], [-hw, back]], -hl, -hl + 0.03, TIN);
  s.prism([[hw, h], [hw, back], [-hw, back]], hl - 0.03, hl, TIN);
  // The yard side: the service window under its awning, the counter, the door and its bulb.
  slab(s, '-x', -hw, -1.2, 1.2, 0, 0.05, 1.0, 2.1, '#2b2b2b');
  slab(s, '-x', -hw, -1.1, 1.1, 0, 0.07, 1.1, 2.0, C.lit, 'lit');
  slab(s, '-x', -hw, -1.3, 1.3, 0, 0.45, 0.95, 1.02, '#6f5a42');
  s.prism([[-hw, 2.45], [-hw, 2.35], [-hw - 1.1, 2.0], [-hw - 1.1, 2.1]], -1.5, 1.5, '#a63a2a', 'roof');
  door(s, '-x', -hw, hl - 1.4, 0, '#5a4a3a', 0.85);
  // A window AC on the road side, tires at one end, drums at the other.
  slab(s, '+x', hw, -hl + 1.5, -hl + 2.2, 0, 0.45, 1.3, 1.8, '#c9c6bc');
  for (let k = 0; k < 4; k++) s.lathe([[k * 0.22, 0.34], [k * 0.22 + 0.2, 0.34], [k * 0.22 + 0.2, 0.18], [k * 0.22, 0.18]], -hw + 0.7, -hl - 0.6, 10, '#1f1f1f');
  for (const [x, c] of [[-0.6, '#3a5a8a'], [0.2, '#8a3a2a']] as const) s.lathe([[0, 0.3], [0.9, 0.3]], x, hl + 0.5, 10, c);
  return { s, signs: [{ lines: ['SALVAGE'], x: hw + 0.06, y: 0.6, z: h - 1.0, w: Math.min(L - 3, 4.6), h: 0.8, face: '+x', bg: '#e0dbcc', fg: '#8a2a1a', font: 'Georgia, serif' }] };
}

const BRICK = '#8a4836', STONE = '#b9b0a0';

/** The children's home; `yard` the room behind it on its lot (m back from its back wall, and its
 *  half width along the front). */
export function childrensHome(L: number, D: number, h: number, rng: Rng, yard: { back: number; half: number }): { s: Shapes; signs: Sign[]; december: Shapes } {
  const s = new Shapes(), hw = D / 2, hl = L / 2, floors = Math.max(2, Math.min(3, Math.round(h / 3.3))), fh = (h - 0.9) / floors;
  s.box(-hw, hw, -hl, hl, 0, h - 0.4, BRICK);
  s.box(-hw - 0.06, hw + 0.06, -hl - 0.06, hl + 0.06, 0, 0.7, STONE);
  for (let f = 1; f < floors; f++) s.box(-hw - 0.04, hw + 0.04, -hl - 0.04, hl + 0.04, f * fh + 0.35, f * fh + 0.5, STONE);
  s.box(-hw - 0.25, hw + 0.25, -hl - 0.25, hl + 0.25, h - 0.4, h, STONE);
  // Windows on every floor, the door's bay on the ground floor left clear; a few boarded up.
  const board = (face: Face, plane: number, u: number, z0: number, z1: number) => slab(s, face, plane, u - 0.55, u + 0.55, 0, 0.1, z0 - 0.05, z1 + 0.05, '#a08a62');
  const walls: [Face, number, number, number][] = [['+x', hw, -hl, hl], ['-x', -hw, -hl, hl], ['+y', hl, -hw, hw], ['-y', -hl, -hw, hw]];
  for (const [face, plane, a, b] of walls) for (let f = 0; f < floors; f++) {
    const z0 = f * fh + (f ? 0.9 : 1.2), z1 = z0 + 1.6;
    for (const u of spread(a + 1.2, b - 1.2, 2.6, face === '+x' && f === 0 ? [[-2.2, 2.2]] : [])) {
      if (face === '+y' && u > 0.5 && u < 3) continue; // the fire escape's door
      if (rng.chance(0.06)) board(face, plane, u, z0, z1); else window(s, face, plane, u, z0, z1, 1.0, true);
    }
  }
  // Water stains run down from the cornice where the roof leaks.
  for (let k = 0; k < 3; k++) { const u = -hl + 2 + rng.next() * (L - 4); slab(s, '+x', hw, u - 0.4, u + 0.4, 0, 0.015, h - 3.4, h - 0.4, shadeHex(BRICK, 0.72)); }
  // The front: the stoop, its steps, the door and its pediment, the banner over it.
  s.box(hw, hw + 1.6, -1.6, 1.6, 0, 0.45, STONE);
  steps(s, '+x', hw + 1.6, 0, 0.45, 2, 2.4, STONE);
  slab(s, '+x', hw, -1.0, 1.0, 0, 0.06, 0.45, 2.95, '#e2ddd0');
  door(s, '+x', hw, -0.45, 0.45, '#3f4f3a', 0.85);
  door(s, '+x', hw, 0.45, 0.45, '#3f4f3a', 0.85);
  s.prism([[hw, 3.05], [hw + 0.5, 3.05], [hw + 0.5, 3.2], [hw, 3.6]], -1.3, 1.3, STONE);
  for (const y of [-3.6, 3.6]) slab(s, '+x', hw, y - 0.05, y + 0.05, 0, 0.12, 3.6, 5.2, '#4a4a4a');
  // The fire escape down the +Y end: a landing at each floor, its rail, the ladder between.
  for (let f = 1; f < floors; f++) {
    const z = f * fh + 0.4;
    s.box(-1.0, 3.2, hl, hl + 1.2, z, z + 0.08, '#2e2e2e');
    s.box(-1.0, 3.2, hl + 1.15, hl + 1.2, z, z + 1.0, '#2e2e2e');
    for (const x of [-1.0, 3.15]) s.box(x, x + 0.05, hl, hl + 1.2, z, z + 1.0, '#2e2e2e');
    s.prism([[2.6, z + 0.08], [2.75, z + 0.08], [0.05 + (f === 1 ? -0.4 : 0), z - fh + 0.2], [-0.1 + (f === 1 ? -0.4 : 0), z - fh + 0.2]], hl + 0.5, hl + 0.56, '#2e2e2e');
  }
  // The flat roof: the membrane, the blue tarp weighted with bricks, buckets under the worst of it.
  s.box(-hw + 0.25, hw - 0.25, -hl + 0.25, hl - 0.25, h - 0.45, h - 0.38, '#5f5d58', 'roof');
  const tx = rng.range(-hw + 2, hw - 6), ty = rng.range(-hl + 2, hl - 8);
  s.box(tx, tx + 4.5, ty, ty + 6.5, h - 0.38, h - 0.33, '#2f5fa8', 'roof');
  for (const [x, y] of [[tx, ty], [tx + 4.5, ty], [tx, ty + 6.5], [tx + 4.5, ty + 6.5], [tx + 2.2, ty + 3.2]]) s.box(x - 0.15, x + 0.15, y - 0.1, y + 0.1, h - 0.33, h - 0.25, BRICK, 'roof');
  for (let k = 0; k < 4; k++) {
    const x = rng.range(-hw + 1, hw - 1), y = rng.range(-hl + 1, hl - 1);
    s.lathe([[h - 0.38, 0.13], [h - 0.1, 0.16], [h - 0.1, 0]], x, y, 8, k % 2 ? '#d8c040' : '#c0c4c4', 'roof');
  }
  s.box(-hw + 1, -hw + 2.2, hl - 3, hl - 1.2, h - 0.38, h + 0.6, '#9ea3a3', 'roof');
  // The yard behind: chain link on posts around it, a gate, the swing set.
  const yb = -hw - Math.max(2, yard.back - 0.3), yh = Math.max(hl, yard.half - 0.3), post = '#8f948f';
  for (const [x0, x1, y0, y1] of [[yb, -hw, -yh, -yh], [yb, -hw, yh, yh], [yb, yb, -yh, yh]]) {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(len / 2.5));
    for (let k = 0; k <= n; k++) { const x = x0 + (x1 - x0) * k / n, y = y0 + (y1 - y0) * k / n; s.box(x - 0.04, x + 0.04, y - 0.04, y + 0.04, 0, 1.6, post); }
    for (const z of [0.1, 1.55]) s.box(Math.min(x0, x1) - 0.02, Math.max(x0, x1) + 0.02, Math.min(y0, y1) - 0.02, Math.max(y0, y1) + 0.02, z, z + 0.04, post);
    s.box(Math.min(x0, x1) - 0.005, Math.max(x0, x1) + 0.005, Math.min(y0, y1) - 0.005, Math.max(y0, y1) + 0.005, 0.14, 1.55, '#a7aca8');
  }
  const sx = (yb - hw) / 2 + 0.3, sy = -yh / 2;
  for (const y of [sy - 1.6, sy + 1.6]) for (const d of [-1, 1]) s.prism([[sx, 2.3], [sx + 0.08, 2.3], [sx + d * 0.9 + 0.08, 0], [sx + d * 0.9, 0]], y - 0.04, y + 0.04, '#9a5a3a');
  s.box(sx - 0.04, sx + 0.12, sy - 1.6, sy + 1.6, 2.26, 2.34, '#9a5a3a');
  for (const y of [sy - 0.7, sy + 0.7]) {
    for (const d of [-0.22, 0.22]) s.box(sx + 0.03, sx + 0.05, y + d - 0.01, y + d + 0.01, 0.5, 2.26, '#4a4a4a');
    s.box(sx - 0.12, sx + 0.2, y - 0.26, y + 0.26, 0.45, 0.5, rng.chance(0.5) ? '#2a6a4a' : '#a8382a');
  }
  // December: the tree of shipping boxes in the yard, a star of folded card on top.
  const tree = new Shapes(), bx = (yb - hw) / 2 + 0.2, by = yh / 2;
  let z = 0;
  for (let k = 0; k < 5; k++) {
    const r = 0.95 - k * 0.17, t = 0.5 - k * 0.04, r2 = r * 0.85, turn = k % 2 ? r2 : r;
    tree.box(bx - turn, bx + turn, by - (k % 2 ? r : r2), by + (k % 2 ? r : r2), z, z + t, k % 2 ? '#b08a5a' : '#a37b4c');
    tree.box(bx - turn - 0.01, bx + turn + 0.01, by - 0.05, by + 0.05, z + t - 0.01, z + t + 0.005, '#d8c9a0');
    z += t;
  }
  tree.prism([[bx, z + 0.45], [bx + 0.15, z + 0.2], [bx, z], [bx - 0.15, z + 0.2]], by - 0.04, by + 0.04, '#f2c94a', 'lit');
  const banner: Sign = { lines: ['SWIFTBOX FUTURES', "Tomorrow's valued family, today!"], x: hw + 0.13, y: 0, z: 4.4, w: 7.2, h: 1.5, face: '+x', bg: '#203454', fg: '#f39a2c' };
  return { s, signs: [banner], december: tree };
}
