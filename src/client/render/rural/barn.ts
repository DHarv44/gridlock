// The generated barn (render/rural/), after art/farm_barn.py: board walls on a fieldstone footing,
// big sliding doors on the front (+X, toward the road) and the back, white-trimmed with their X
// braces, a hay door and its hood high in a gable end, a gambrel or a plain gable roof in tin, a
// cupola or two on the ridge, and on some a lean-to shed at one end and a barn quilt on a gable.
// Each farm's paint, roof and those extras come from its seeded Rng. L along the road (Y), D deep (X).
import type { Rng } from '../../../shared/rng';
import { C, type Face, gableRoof, gambrelRoof, shadeHex, slab, window } from './parts';
import { Shapes } from './shapes';

const PAINT = ['#8a2f25', '#8a2f25', '#8a2f25', '#e6e2d8', '#7d7a72', '#5a4030'];
const ROOF = ['#5f6163', '#5f6163', '#a9adb0', '#355040', '#6b2c25'];
const QUILT = ['#c9a227', '#2f4a37', '#7a2f28', '#34465e', '#ecebe6', '#d4732a'];

const pick = <T>(rng: Rng, a: readonly T[]): T => a[Math.floor(rng.next() * a.length)];

export function barn(L: number, D: number, rng: Rng, paint?: string): Shapes {
  const s = new Shapes();
  const wall = paint && rng.chance(0.55) ? paint : pick(rng, PAINT), roof = pick(rng, ROOF);
  const trim = wall === PAINT[3] ? '#8a2f25' : C.trim;
  const gambrel = rng.chance(0.65), lean = rng.chance(0.4) ? (rng.chance(0.5) ? -1 : 1) : 0;
  // The walls on the footprint's edges, where the walk-in's walls are (world/interiors.ts).
  const hw = D / 2, FOOT = 0.6, EAVE = gambrel ? 4.6 : 5.2;
  // The lean-to takes 4.5 m of one end; the barn the rest.
  const ya = -L / 2 + (lean < 0 ? 4.5 : 0), yb = L / 2 - (lean > 0 ? 4.5 : 0), ym = (ya + yb) / 2;
  const ridge = gambrel ? EAVE + hw * 0.66 : EAVE + hw * 0.8;

  s.box(-hw - 0.05, hw + 0.05, ya - 0.05, yb + 0.05, 0, FOOT, C.stone);
  s.box(-hw, hw, ya, yb, FOOT, EAVE, wall);
  for (const x of [-hw, hw]) for (const y of [ya, yb]) s.box(x - 0.1, x + 0.1, y - 0.1, y + 0.1, FOOT, EAVE, trim);
  for (const x of [-hw, hw]) s.box(x - 0.05, x + 0.05, ya, yb, EAVE - 0.25, EAVE, trim);
  if (gambrel) gambrelRoof(s, [[hw, EAVE], [hw * 0.74, EAVE + hw * 0.4], [0, ridge]], ya, yb, roof, wall, trim);
  else gableRoof(s, -hw, hw, ya, yb, EAVE, ridge, roof, wall, 0.5, 0.4);

  // The big doors front and back, the windows down the long walls.
  for (const [face, plane] of [['+x', hw], ['-x', -hw]] as [Face, number][]) {
    slidingDoor(s, face, plane, ym, FOOT, 2.4, 3.9, wall, trim);
    for (const u of [ya + 2.2, yb - 2.2]) if (Math.abs(u - ym) > 4) window(s, face, plane, u, 2.0, 2.9, 0.8, false);
  }
  // The hay door in the gable end away from the lean-to, its hood; a quilt on the other end, now and then.
  const hayY = lean > 0 ? ya : yb, hf: Face = hayY === yb ? '+y' : '-y';
  slab(s, hf, hayY, -1.1, 1.1, 0, 0.06, EAVE + 0.2, EAVE + 2.3, shadeHex(wall, 0.8));
  slab(s, hf, hayY, -1.25, 1.25, 0, 0.08, EAVE + 2.3, EAVE + 2.45, trim);
  for (const d of [-1.2, 1.2]) slab(s, hf, hayY, d - 0.07, d + 0.07, 0, 0.08, EAVE + 0.2, EAVE + 2.3, trim);
  const hs = hayY === yb ? 1 : -1;
  s.prism([[-1.5, EAVE + 2.6], [0, EAVE + 3.3], [1.5, EAVE + 2.6]], Math.min(hayY, hayY + hs * 1.3), Math.max(hayY, hayY + hs * 1.3), roof, 'roof');
  if (rng.chance(0.45)) quilt(s, hayY === yb ? ya : yb, hayY === yb ? '-y' : '+y', EAVE + 1.3, 1.0, rng);
  // Cupolas on the ridge, a vane on the first.
  const n = rng.int(0, 2);
  for (let k = 0; k < n; k++) {
    const y = n === 1 ? ym : ym + (k ? 1 : -1) * (yb - ya) * 0.22;
    s.box(-0.7, 0.7, y - 0.7, y + 0.7, ridge - 0.3, ridge + 1.1, trim);
    for (const face of ['+x', '-x'] as Face[]) slab(s, face, face === '+x' ? 0.7 : -0.7, y - 0.45, y + 0.45, 0, 0.03, ridge + 0.2, ridge + 0.9, C.dark);
    s.prism([[-0.95, ridge + 1.1], [0, ridge + 1.75], [0.95, ridge + 1.1]], y - 0.95, y + 0.95, roof, 'roof');
    if (k === 0) { s.box(-0.03, 0.03, y - 0.03, y + 0.03, ridge + 1.75, ridge + 2.6, C.dark); s.box(-0.5, 0.5, y - 0.02, y + 0.02, ridge + 2.35, ridge + 2.45, C.dark); }
  }
  // The lean-to: a shed against one end, its roof sloping away, open on the front.
  if (lean) {
    const y0 = lean < 0 ? -L / 2 : yb, y1 = lean < 0 ? ya : L / 2, out = lean < 0 ? y0 : y1;
    const high = EAVE - 0.6, low = 3.0;
    s.box(-hw + 0.5, hw - 0.5, y0, y1, 0, 0.1, C.concrete);
    s.box(-hw + 0.5, -hw + 0.7, y0, y1, 0, low, wall);
    s.box(-hw + 0.5, hw - 0.5, Math.min(out, out - lean * 0.2), Math.max(out, out - lean * 0.2), 0, low, wall);
    for (const x of [hw - 0.6, 0]) s.box(x - 0.1, x + 0.1, Math.min(out, out - lean * 0.25), Math.max(out, out - lean * 0.25), 0, low, trim);
    const inner = lean < 0 ? y1 : y0;
    s.prism([[inner, high], [out + lean * 0.35, low - 0.1], [out + lean * 0.35, low + 0.02], [inner, high + 0.12]], -hw + 0.3, hw - 0.3, roof, 'roof', 'x');
  }
  return s;
}

/** A pair of sliding doors centered at `u`, each `w` wide, `h` high: the leaves a shade darker,
 *  white frames and X braces, the track above. */
function slidingDoor(s: Shapes, face: Face, plane: number, u: number, z: number, w: number, h: number, wall: string, trim: string): void {
  const leaf = shadeHex(wall, 0.82), sg = face[0] === '+' ? 1 : -1;
  for (const d of [-1, 1]) {
    const u0 = Math.min(u, u + d * w), u1 = Math.max(u, u + d * w);
    slab(s, face, plane, u0, u1, 0, 0.08, z, z + h, leaf);
    for (const [a, b] of [[u0, u0 + 0.14], [u1 - 0.14, u1]]) slab(s, face, plane, a, b, 0, 0.11, z, z + h, trim);
    for (const zz of [z, z + h / 2 - 0.07, z + h - 0.14]) slab(s, face, plane, u0, u1, 0, 0.11, zz, zz + 0.14, trim);
    // The braces: a strip corner to corner in each half of the leaf, both ways.
    for (const [za, zb] of [[z, z + h / 2], [z + h / 2, z + h]]) for (const [ua, ub] of [[u0, u1], [u1, u0]]) {
      const P = (uu: number, zz: number, o: number): [number, number, number] => (face[1] === 'x' ? [plane + sg * o, uu, zz] : [uu, plane + sg * o, zz]);
      const t = 0.09;
      s.quad(P(ua, za, 0.1), P(ua, za + t * 1.5, 0.1), P(ub, zb, 0.1), P(ub, zb - t * 1.5, 0.1), face[1] === 'x' ? [sg, 0, 0] : [0, sg, 0], trim);
    }
  }
  slab(s, face, plane, u - w * 2 - 0.4, u + w * 2 + 0.4, 0, 0.14, z + h + 0.05, z + h + 0.22, C.dark);
}

/** A barn quilt: a painted square set on its point in a gable end, four colors and a white border. */
function quilt(s: Shapes, y: number, face: Face, zc: number, r: number, rng: Rng): void {
  const sg = face === '+y' ? 1 : -1, o = 0.05, out: [number, number, number] = [0, sg, 0];
  const P = (x: number, z: number, d = o): [number, number, number] => [x, y + sg * d, z];
  s.quad(P(-r - 0.12, zc), P(0, zc - r - 0.12), P(r + 0.12, zc), P(0, zc + r + 0.12), out, C.trim);
  const cols = [pick(rng, QUILT), pick(rng, QUILT)];
  const pts: [number, number][] = [[r, 0], [0, r], [-r, 0], [0, -r]];
  pts.forEach(([x, z], i) => {
    const [nx, nz] = pts[(i + 1) % 4];
    s.tri(P(0, zc, o + 0.01), P(x, zc + z, o + 0.01), P(nx, zc + nz, o + 0.01), out, cols[i % 2]);
  });
}
