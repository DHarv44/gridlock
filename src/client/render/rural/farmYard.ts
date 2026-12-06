// The rest of a generated farmyard (render/rural/), after art/farm_yard.py: the silo (a concrete
// stave silo with steel hoops and a galvanized dome, or a blue glass-lined one), the grain bin
// (corrugated rings, a ribbed cone roof and its vent cap, a door and ladder) and the machine shed
// (a steel pole shed, a big sliding door in each bay of its front and a walk door between). Sizes
// from the footprint (L along the road, Y; D deep, X), height from the pack; looks from the Rng.
import type { Rng } from '../../../shared/rng';
import { C, door, type Face, gableRoof, shadeHex, slab } from './parts';
import { Shapes } from './shapes';

const SHED = ['#7a7f85', '#7a7f85', '#b8ad94', '#5f7356', '#8a2f25', '#d9d6ce'];
const SHED_ROOF = ['#a9adb0', '#5f6163', '#6b2c25', '#355040'];
const pick = <T>(rng: Rng, a: readonly T[]): T => a[Math.floor(rng.next() * a.length)];

export function silo(L: number, D: number, h: number, rng: Rng): Shapes {
  const s = new Shapes();
  const r = Math.min(L, D) / 2 - 0.2, blue = rng.chance(0.3);
  const wall = blue ? '#2c3f66' : '#b8bcbc', dome = blue ? '#c9ccce' : C.galv, top = h - r * 0.45;
  s.lathe([[0, r + 0.2], [0.15, r + 0.2]], 0, 0, 16, C.block);
  s.lathe([[0.15, r], [top, r]], 0, 0, 20, wall, 'body', false);
  // A dome: a few rings up to the vent cap.
  s.lathe([[top, r + 0.05], [top + r * 0.2, r * 0.92], [top + r * 0.36, r * 0.65], [top + r * 0.45, r * 0.25], [top + r * 0.45, 0]], 0, 0, 20, dome, 'roof');
  s.lathe([[top + r * 0.45, 0.35], [top + r * 0.45 + 0.4, 0.35]], 0, 0, 8, C.dark);
  if (!blue) for (let z = 1.2; z < top; z += 1.1) s.lathe([[z, r + 0.03], [z + 0.08, r + 0.03]], 0, 0, 20, C.dark, 'body', false);
  else s.lathe([[top - 0.9, r + 0.03], [top - 0.6, r + 0.03]], 0, 0, 20, '#e8e6e0', 'body', false);
  // The unloading chute up the front, its ladder cage.
  s.box(r - 0.1, r + 0.6, -0.35, 0.35, 0.15, top, blue ? '#e8e6e0' : shadeHex(wall, 0.85));
  for (let z = 2.5; z < top; z += 0.9) s.box(r + 0.6, r + 1.25, -0.4, 0.4, z, z + 0.05, C.dark);
  for (const y of [-0.4, 0.4]) s.box(r + 1.2, r + 1.26, y - 0.03, y + 0.03, 2.5, top, C.dark);
  return s;
}

export function grainBin(L: number, D: number, h: number, rng: Rng): Shapes {
  const s = new Shapes();
  const r = Math.min(L, D) / 2 - 0.15, eave = h * rng.range(0.6, 0.68), cap = h;
  s.lathe([[0, r + 0.25], [0.2, r + 0.25]], 0, 0, 16, C.concrete);
  // Corrugated rings: alternate a bright and a dull band.
  for (let z = 0.2, k = 0; z < eave - 0.01; z += 0.85, k++) s.lathe([[z, r], [Math.min(eave, z + 0.85), r]], 0, 0, 20, k % 2 ? C.galv : shadeHex(C.galv, 0.9), 'body', false);
  s.lathe([[eave, r + 0.15], [cap - 0.6, 0.45], [cap - 0.6, 0]], 0, 0, 20, shadeHex(C.galv, 1.04), 'roof');
  s.lathe([[cap - 0.6, 0.5], [cap - 0.3, 0.5], [cap, 0.1], [cap, 0]], 0, 0, 8, C.galv, 'roof');
  slab(s, '+x', r - 0.05, -0.45, 0.45, 0, 0.12, 0.3, 1.5, shadeHex(C.galv, 0.75));
  for (const y of [0.85, 1.25]) s.box(r - 0.05, r + 0.15, y - 0.03, y + 0.03, 0.3, eave, C.dark);
  for (let z = 0.6; z < eave; z += 0.4) s.box(r + 0.1, r + 0.15, 0.85, 1.25, z, z + 0.04, C.dark);
  // The aeration fan on the side.
  s.box(-0.5, 0.5, -r - 0.7, -r + 0.1, 0.2, 1.2, '#4f6e4f');
  return s;
}

export function machineShed(L: number, D: number, h: number, rng: Rng, paint?: string): Shapes {
  const s = new Shapes();
  const wall = paint && rng.chance(0.5) ? paint : pick(rng, SHED), roof = pick(rng, SHED_ROOF);
  const hw = D / 2, hl = L / 2, eave = h - 1.4, ridge = h;
  const bays = Math.max(2, Math.round((2 * hl) / 6)), wains = shadeHex(wall, 0.7);
  s.box(-hw, hw, -hl, hl, 0, 0.08, C.concrete);
  // Closed back and ends: the wainscot band, the steel above; the gables in the roof call.
  s.box(-hw, -hw + 0.15, -hl, hl, 0, eave, wall);
  for (const y of [-hl, hl - 0.15]) s.box(-hw, hw, y, y + 0.15, 0, eave, wall);
  slab(s, '-x', -hw, -hl, hl, 0, 0.03, 0, 1.0, wains);
  for (const [face, plane] of [['-y', -hl], ['+y', hl]] as [Face, number][]) slab(s, face, plane, -hw, hw, 0, 0.03, 0, 1.0, wains);
  // The front, closed (its walk-in's front wall is solid but for the door, world/interiors.ts): a big
  // sliding door in each bay between the posts, a walk door in the middle where the doorway is.
  s.box(hw - 0.15, hw, -hl, hl, 0, eave, wall);
  slab(s, '+x', hw, -hl, hl, 0, 0.03, 0, 1.0, wains);
  const leaf = shadeHex(wall, 0.8), track = eave - 0.75, mid = 0.85;
  for (let k = 0; k < bays; k++) {
    const y0 = -hl + (2 * hl * k) / bays + 0.3, y1 = -hl + (2 * hl * (k + 1)) / bays - 0.3;
    // Cut around the walk door.
    const runs = y0 < mid && y1 > -mid ? [[y0, -mid], [mid, y1]] : [[y0, y1]];
    for (const [a, b] of runs) if (b - a > 1.4) {
      slab(s, '+x', hw, a, b, 0, 0.08, 0.08, track, leaf);
      for (const [u0, u1] of [[a, a + 0.12], [b - 0.12, b]]) slab(s, '+x', hw, u0, u1, 0, 0.1, 0.08, track, wains);
      slab(s, '+x', hw, a, b, 0, 0.1, track / 2 - 0.06, track / 2 + 0.06, wains);
      slab(s, '+x', hw, a - 0.2, b + 0.2, 0, 0.14, track + 0.05, track + 0.2, C.dark);
    }
  }
  for (let k = 0; k <= bays; k++) {
    const y = -hl + (2 * hl * k) / bays;
    if (Math.abs(y) < mid + 0.2) continue;
    slab(s, '+x', hw, Math.max(-hl, y - 0.12), Math.min(hl, y + 0.12), 0, 0.12, 0, eave, shadeHex(wall, 0.9));
  }
  door(s, '+x', hw, 0, 0.08, leaf);
  gableRoof(s, -hw, hw, -hl, hl, eave, ridge, roof, wall, 0.35, 0.3);
  return s;
}
