// The livestock auction's sale barn and the packing plant's buildings, generated (render/rural/),
// after Artist 3's models (art/auction_barn.py; art/packing_plant.py, packing_yard.py on
// art/packing-plant):
//   saleBarn   cream steel siding over a green kickboard, green trim at the corners, the green tin
//              gable roof (its gable end to the front) with a ridge vent; the wide front doorway into
//              the lobby under a canopy and LIVESTOCK AUCTION; the cattle's doors in the back; high
//              windows down the sides; lamps
//   plantHall  white insulated panels with their seams on a concrete skirt, the blue band under the
//              roof, a two-story office across the front under the plant's name, shipping docks down
//              one side (dock doors, black shelters, bumpers), the receiving door at the back under a
//              canopy, condensers, a penthouse and fans on the roof
//   coldStore  the same panels, taller, docks on its front, condensers on top
//   boiler     a brick boiler house with its roll-up door, the steel stack behind it, a water tank
// L along the front (Y), D deep (X), the front +X. Matter-of-fact: nothing graphic.
import type { Rng } from '../../../shared/rng';
import { C, type Face, flatRoof, gableRoofX, panes, shadeHex, slab, spread } from './parts';
import { Shapes } from './shapes';
import type { Sign } from './signs';

const LA = { siding: '#d6d1bf', trim: '#3a5742', roof: '#425e4a', board: '#8f7352' };
const PP = { panel: '#e0e2de', seam: '#b8bdbd', band: '#45668c', door: '#c2c4c2', seal: '#1a1a1c', roof: '#bdbfbd', brick: '#8f4a38' };

export function saleBarn(L: number, D: number, h: number, _rng: Rng): { s: Shapes; signs: Sign[] } {
  const s = new Shapes(), hw = D / 2, hl = L / 2, eave = Math.min(5.5, h - 2.5), ridge = h;
  s.box(-hw, hw, -hl, hl, 0, eave, LA.siding);
  // The kickboard, the battens every 1.2 m on the long walls, the trim at the corners and eaves.
  s.box(-hw - 0.04, hw + 0.04, -hl - 0.04, hl + 0.04, 0, 1.0, LA.trim);
  for (const [face, plane] of [['+y', hl], ['-y', -hl]] as [Face, number][]) {
    for (let u = -hw + 0.6; u < hw; u += 1.2) slab(s, face, plane, u - 0.04, u + 0.04, 0, 0.04, 1.0, eave, shadeHex(LA.siding, 0.92));
    panes(s, face, plane, spread(-hw + 2, hw - 2, 4), 3.4, 4.4, 1.4, LA.trim);
  }
  for (const x of [-hw, hw]) for (const y of [-hl, hl]) s.box(x - 0.12, x + 0.12, y - 0.12, y + 0.12, 0, eave, LA.trim);
  gableRoofX(s, -hl, hl, -hw, hw, eave, ridge, LA.roof, LA.siding, 0.5, 0.4, LA.trim);
  // The ridge vent along the top.
  s.box(-hw + 3, hw - 3, -0.5, 0.5, ridge + 0.1, ridge + 0.55, shadeHex(LA.roof, 0.85), 'roof');
  // The front: the wide doorway (its doors pushed back), the canopy on brackets, lamps either side.
  slab(s, '+x', hw, -2.6, 2.6, 0, 0.06, 0, 3.2, LA.trim);
  slab(s, '+x', hw, -2.4, 2.4, 0, 0.08, 0, 3.0, '#2e3430');
  slab(s, '+x', hw, -2.4, -0.82, 0, 0.1, 0, 3.0, shadeHex(LA.siding, 0.85));
  slab(s, '+x', hw, 0.82, 2.4, 0, 0.1, 0, 3.0, shadeHex(LA.siding, 0.85));
  s.box(hw, hw + 2.4, -3.4, 3.4, 3.5, 3.65, LA.roof, 'roof');
  for (const y of [-3.2, 3.2]) s.box(hw + 2.2, hw + 2.34, y - 0.07, y + 0.07, 0, 3.5, LA.trim);
  for (const y of [-3.0, 3.0]) slab(s, '+x', hw, y - 0.15, y + 0.15, 0, 0.25, 3.0, 3.3, '#e8d9b0', 'lit');
  panes(s, '+x', hw, [-hl + 2.8, hl - 2.8], 1.2, 2.4, 1.6, LA.trim);
  // The back: the cattle's doors to the passages, lamps over them.
  for (const y of [-8, 8].map((v) => Math.max(-hl + 2, Math.min(hl - 2, (v * L) / 32)))) {
    slab(s, '-x', -hw, y - 1.3, y + 1.3, 0, 0.06, 0, 2.8, LA.trim);
    slab(s, '-x', -hw, y - 1.2, y + 1.2, 0, 0.09, 0, 2.7, LA.board);
    slab(s, '-x', -hw, y - 0.15, y + 0.15, 0, 0.25, 3.0, 3.3, '#e8d9b0', 'lit');
  }
  return { s, signs: [{ lines: ['LIVESTOCK AUCTION'], x: hw + 0.02, y: 0, z: eave + 0.9, w: Math.min(L - 4, 11), h: 1.1, face: '+x', bg: LA.trim, fg: '#f0ede2' }] };
}

/** A panel-clad block: the skin, seams every `every` m, the concrete skirt, the blue band. */
function clad(s: Shapes, x0: number, x1: number, y0: number, y1: number, h: number, every = 3): void {
  s.box(x0, x1, y0, y1, 0, h, PP.panel);
  s.box(x0 - 0.05, x1 + 0.05, y0 - 0.05, y1 + 0.05, 0, 1.2, C.concrete);
  s.box(x0 - 0.04, x1 + 0.04, y0 - 0.04, y1 + 0.04, h - 1.2, h, PP.band);
  for (const [face, plane, a, b] of [['+x', x1, y0, y1], ['-x', x0, y0, y1], ['+y', y1, x0, x1], ['-y', y0, x0, x1]] as [Face, number, number, number][]) {
    for (let u = a + every; u < b - 0.5; u += every) slab(s, face, plane, u - 0.03, u + 0.03, 0, 0.03, 1.2, h - 1.2, PP.seam);
  }
}

/** A truck dock on a face: the roll-up door, its black shelter, the bumpers and a lamp. */
function dock(s: Shapes, face: Face, plane: number, u: number): void {
  slab(s, face, plane, u - 1.75, u + 1.75, 0, 0.5, 1.2, 4.4, PP.seal);
  slab(s, face, plane, u - 1.4, u + 1.4, 0, 0.52, 1.2, 4.0, PP.door);
  for (const v of [u - 1.1, u + 1.1]) slab(s, face, plane, v - 0.15, v + 0.15, 0, 0.18, 0.9, 1.25, PP.seal);
  slab(s, face, plane, u - 0.15, u + 0.15, 0, 0.3, 4.7, 4.9, '#e8d9b0', 'lit');
}

function rooftop(s: Shapes, x0: number, x1: number, y0: number, y1: number, z: number): void {
  for (let x = x0 + 4; x + 3 <= x1 - 2; x += 7) {
    s.box(x, x + 3, y0 + 2, y0 + 4.2, z, z + 1.6, '#a9adb0', 'roof');
    for (const y of [y0 + 2.6, y0 + 3.6]) s.lathe([[z + 1.6, 0.4], [z + 1.7, 0.4]], x + 1.5, y, 8, C.dark, 'roof');
  }
  s.box((x0 + x1) / 2 - 3, (x0 + x1) / 2 + 3, (y0 + y1) / 2 - 2.5, (y0 + y1) / 2 + 2.5, z, z + 2.6, PP.panel, 'roof');
  for (let y = y0 + 6; y < y1 - 6; y += 9) s.lathe([[z, 0.6], [z + 0.9, 0.6], [z + 0.9, 0.7], [z + 1.0, 0]], x1 - 4, y, 10, '#9ea3a3', 'roof');
}

export function plantHall(L: number, D: number, h: number, _rng: Rng): { s: Shapes; signs: Sign[] } {
  const s = new Shapes(), hw = D / 2, hl = L / 2, off = 6;
  // The hall, and the office's two stories across its front.
  clad(s, -hw, hw - off, -hl, hl, h);
  s.box(hw - off, hw, -hl + 4, hl - 4, 0, 7.2, '#d8d3c4');
  s.box(hw - off - 0.05, hw + 0.05, -hl + 3.95, hl - 3.95, 7.2, 7.6, PP.band);
  flatRoof(s, hw - off, hw, -hl + 4, hl - 4, 7.2, 0.4, PP.roof, '#d8d3c4', PP.band);
  for (const z of [1.2, 4.6]) panes(s, '+x', hw, spread(-hl + 5, hl - 5, 2.4, [[-2, 2]]), z, z + 1.5, 1.8, PP.band);
  slab(s, '+x', hw, -1.6, 1.6, 0, 0.08, 0, 2.6, PP.band);
  slab(s, '+x', hw, -1.4, 1.4, 0, 0.1, 0, 2.4, C.lit, 'lit');
  s.box(hw, hw + 2.2, -2.4, 2.4, 2.9, 3.05, PP.band, 'roof');
  flatRoof(s, -hw, hw - off, -hl, hl, h, 0.5, PP.roof, PP.panel, PP.band);
  // The shipping docks down the +Y side, the receiving door at the back under its canopy.
  for (let u = -hw + 5; u <= hw - off - 4; u += 4.4) dock(s, '+y', hl, u);
  s.box(-hw - 5, -hw, -4, 4, 4.4, 4.6, PP.roof, 'roof');
  for (const y of [-3.8, 3.8]) s.box(-hw - 4.9, -hw - 4.7, y - 0.1, y + 0.1, 0, 4.4, '#7a8084');
  slab(s, '-x', -hw, -2, 2, 0, 0.08, 0, 3.6, PP.door);
  rooftop(s, -hw, hw - off, -hl, hl, h);
  return { s, signs: [{ lines: ['BAYHAVEN PACKING CO.'], x: hw + 0.02, y: 0, z: 6.4, w: Math.min(L - 10, 16), h: 1.1, face: '+x', bg: '#f4f2ec', fg: PP.band }] };
}

export function coldStore(L: number, D: number, h: number, _rng: Rng): Shapes {
  const s = new Shapes(), hw = D / 2, hl = L / 2;
  clad(s, -hw, hw, -hl, hl, h, 3.5);
  for (const u of spread(-hl + 3, hl - 3, 6)) dock(s, '+x', hw, u);
  flatRoof(s, -hw, hw, -hl, hl, h, 0.5, PP.roof, PP.panel, PP.band);
  rooftop(s, -hw, hw, -hl, hl, h);
  return s;
}

export function boilerHouse(L: number, D: number, h: number, _rng: Rng): Shapes {
  const s = new Shapes(), hw = D / 2, hl = L / 2, eave = Math.min(6, h);
  s.box(-hw, hw, -hl, hl, 0, eave, PP.brick);
  s.box(-hw - 0.1, hw + 0.1, -hl - 0.1, hl + 0.1, eave, eave + 0.3, C.concrete);
  s.box(-hw + 0.1, hw - 0.1, -hl + 0.1, hl - 0.1, eave + 0.3, eave + 0.35, '#757573', 'roof');
  slab(s, '+x', hw, -1.6, 1.6, 0, 0.06, 0, 3.6, PP.door);
  slab(s, '+x', hw, -1.8, 1.8, 0, 0.1, 3.6, 3.85, C.concrete);
  for (const [face, plane] of [['+y', hl], ['-y', -hl]] as [Face, number][]) panes(s, face, plane, [-hw / 2, hw / 2], 3.6, 5.0, 1.2, C.concrete, false);
  // The stack beside the back wall (inside the footprint), its bands; the water tank on the side.
  s.lathe([[0, 0.9], [0.4, 0.9], [0.4, 0.7], [eave + 20, 0.6]], -hw + 1, -hl + 1, 12, '#6f7472', 'roof');
  for (let z = eave; z < eave + 19; z += 4) s.lathe([[z, 0.66], [z + 0.25, 0.66]], -hw + 1, -hl + 1, 12, C.dark, 'roof', false);
  s.lathe([[eave + 0.35, 1.2], [eave + 2.6, 1.2], [eave + 3, 0]], hw - 1.6, hl - 1.6, 12, C.galv, 'roof');
  return s;
}
