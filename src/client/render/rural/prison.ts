// The state prison's buildings, generated (render/rural/), after Artist 3's models (art/prison_*.py):
//   cellblock  tan block walls on a gray plinth, a slit window to every cell on both tiers, the
//              doorways at both ends of the day room, a flat roof behind its parapet with skylights
//              over the day room and rooftop units
//   mess       the same block, high strip windows, its double doors, the kitchen's hood stack and the
//              delivery door at the back under a canopy, a condenser
//   booth      the gatehouse booth: concrete to the sills, glass all around, a flat roof overhanging,
//              CHECKPOINT on its front
//   tower      a guard tower: steel legs braced up to the floor, the cab with windows all around and its
//              catwalk, a ladder, the searchlight
// The walk-ins' walls stand on their footprints' edges, where the floor plans' are
// (world/siteInteriors.ts). L along the front (Y), D deep (X), the front +X.
import type { Rng } from '../../../shared/rng';
import { C, door, type Face, flatRoof, panes, shadeHex, slab } from './parts';
import { Shapes } from './shapes';
import type { Sign } from './signs';

export const PR = { tan: '#b3a387', gray: '#8f8f8a', steel: '#617066', dark: '#292b2b', white: '#e0e0d9', roof: '#757573', pane: '#384550', orange: '#db661f' };

/** The block's skin: the walls, the plinth and two bands of coursing. */
function block(s: Shapes, hw: number, hl: number, h: number): void {
  s.box(-hw, hw, -hl, hl, 0, h, PR.tan);
  s.box(-hw - 0.06, hw + 0.06, -hl - 0.06, hl + 0.06, 0, 0.7, PR.gray);
  for (const z of [2.9, h - 0.9]) s.box(-hw - 0.03, hw + 0.03, -hl - 0.03, hl + 0.03, z, z + 0.18, shadeHex(PR.tan, 0.88));
}

/** A steel door (or a pair) in a recess on a face, its frame and a caged lamp over it. */
function steelDoor(s: Shapes, face: Face, plane: number, u: number, w: number, hgt: number): void {
  slab(s, face, plane, u - w / 2 - 0.15, u + w / 2 + 0.15, 0, 0.06, 0, hgt + 0.15, PR.gray);
  slab(s, face, plane, u - w / 2, u + w / 2, 0, 0.08, 0, hgt, PR.steel);
  slab(s, face, plane, u - 0.02, u + 0.02, 0, 0.1, 0, hgt, PR.dark);
  slab(s, face, plane, u - 0.2, u + 0.2, 0, 0.2, hgt + 0.35, hgt + 0.6, '#e8d9b0', 'lit');
}

export function cellblock(L: number, D: number, h: number, _rng: Rng): Shapes {
  const s = new Shapes(), hw = D / 2, hl = L / 2, eave = h - 0.6;
  block(s, hw, hl, eave);
  // A slit window to every cell, both tiers, both long walls; the cells as the floor plan lays them.
  const n = Math.max(1, Math.min(10, Math.floor((D - 12.3) / 2.5))), d0 = (D - 0.3 + 0.3 - n * 2.5) / 2;
  const us = Array.from({ length: n }, (_, j) => hw - (d0 + (j + 0.5) * 2.5));
  for (const [face, plane] of [['+y', hl], ['-y', -hl]] as [Face, number][]) {
    for (const u of us) for (const [z0, z1] of [[1.5, 2.5], [4.7, 5.7]]) {
      slab(s, face, plane, u - 0.2, u + 0.2, 0, 0.03, z0 - 0.08, z1 + 0.08, PR.gray);
      slab(s, face, plane, u - 0.12, u + 0.12, 0, 0.05, z0, z1, C.lit, 'lit');
    }
  }
  // The day room's doorways, front and back.
  steelDoor(s, '+x', hw, 0, 1.6, 2.4);
  steelDoor(s, '-x', -hw, 0, 1.6, 2.4);
  flatRoof(s, -hw, hw, -hl, hl, eave, 0.6, PR.roof, PR.tan, PR.gray);
  // Skylights down the middle over the day room; rooftop units at the ends.
  for (let x = -hw + 6; x <= hw - 6; x += 6) s.box(x - 1.2, x + 1.2, -1.4, 1.4, eave, eave + 0.45, PR.pane, 'roof');
  for (const x of [-hw + 2.5, hw - 2.5]) {
    s.box(x - 1.2, x + 1.2, hl - 4, hl - 1.5, eave, eave + 1.3, '#9ea3a3', 'roof');
    s.box(x - 0.9, x + 0.9, hl - 3.7, hl - 1.8, eave + 1.3, eave + 1.38, PR.dark, 'roof');
  }
  return s;
}

export function messHall(L: number, D: number, h: number, _rng: Rng): Shapes {
  const s = new Shapes(), hw = D / 2, hl = L / 2, eave = h - 1.2;
  block(s, hw, hl, eave);
  // High strip windows down the long walls and the front, clear of the doors.
  for (const [face, plane, a, b] of [['+y', hl, -hw + 1.5, hw - 1.5], ['-y', -hl, -hw + 1.5, hw - 1.5], ['+x', hw, -hl + 1.5, hl - 1.5]] as [Face, number, number, number][]) {
    const us: number[] = [];
    for (let u = a + 0.9; u <= b - 0.9; u += 2.4) if (face !== '+x' || Math.abs(u) > 2.2) us.push(u);
    panes(s, face, plane, us, 2.4, 3.2, 1.6, PR.gray);
  }
  steelDoor(s, '+x', hw, -0.85, 1.6, 2.4);
  steelDoor(s, '+x', hw, 0.85, 1.6, 2.4);
  // The kitchen's delivery door at the back, its canopy; the hood's stack and a condenser.
  steelDoor(s, '-x', -hw, hl - 2.4, 1.4, 2.4);
  s.box(-hw - 2.2, -hw, hl - 4.2, hl - 0.6, 3.0, 3.15, PR.steel, 'roof');
  for (const y of [hl - 4.0, hl - 0.8]) s.box(-hw - 2.15, -hw - 2.0, y - 0.07, y + 0.07, 0, 3.0, PR.steel);
  s.box(-hw - 1.6, -hw - 0.2, -hl + 1, -hl + 2.8, 0, 1.4, '#9ea3a3');
  flatRoof(s, -hw, hw, -hl, hl, eave, 0.5, PR.roof, PR.tan, PR.gray);
  s.lathe([[eave, 0.45], [eave + 2.6, 0.45], [eave + 2.6, 0.6], [eave + 2.9, 0.6], [eave + 2.9, 0]], -hw + 2, hl - 3, 10, '#a9adb0', 'roof');
  for (const y of [-hl + 4, 0]) s.box(-1, 1, y - 1, y + 1, eave, eave + 0.8, '#9ea3a3', 'roof');
  return s;
}

export function booth(L: number, D: number, h: number, _rng: Rng): { s: Shapes; signs: Sign[] } {
  const s = new Shapes(), hw = D / 2, hl = L / 2, sill = 1.05, head = h - 0.75;
  s.box(-hw, hw, -hl, hl, 0, sill, PR.gray);
  s.box(-hw + 0.05, hw - 0.05, -hl + 0.05, hl - 0.05, sill, head, C.lit, 'lit');
  // Mullions at the corners and between the panes.
  for (const x of [-hw, hw]) for (const y of [-hl, hl, 0]) s.box(x - 0.07, x + 0.07, y - 0.07, y + 0.07, sill, head, PR.steel);
  for (const y of [-hl, hl]) for (const x of [-hw + D / 3, hw - D / 3]) s.box(x - 0.06, x + 0.06, y - 0.07, y + 0.07, sill, head, PR.steel);
  s.box(-hw, hw, -hl, hl, head, h - 0.3, PR.white);
  s.box(-hw - 0.5, hw + 0.5, -hl - 0.5, hl + 0.5, h - 0.3, h, PR.white, 'roof');
  // The door on the inside (-X), a stripe on the plinth.
  door(s, '-x', -hw, hl / 2, 0, PR.steel, 0.9);
  slab(s, '+x', hw, -hl, hl, 0, 0.02, 0.15, 0.35, PR.orange);
  return { s, signs: [{ lines: ['CHECKPOINT'], x: hw + 0.52, y: 0, z: h - 0.15, w: Math.min(L - 0.6, 3.6), h: 0.26, face: '+x', bg: '#1d2b44', fg: '#f2f2ee' }] };
}

export function tower(L: number, D: number, h: number, _rng: Rng): Shapes {
  const s = new Shapes(), hw = Math.min(L, D) / 2, floor = h - 3.5, cab = hw - 0.45, top = h - 1.0;
  // Four legs, braced in X on each face up to the floor.
  const leg = hw - 0.3;
  for (const x of [-leg, leg]) for (const y of [-leg, leg]) s.box(x - 0.13, x + 0.13, y - 0.13, y + 0.13, 0, floor, PR.steel);
  for (const y of [-leg, leg]) for (let z = 0.4; z + 2 <= floor; z += 2.2) {
    for (const [a, b] of [[-leg, leg], [leg, -leg]]) s.prism([[a, z], [a, z + 0.12], [b, z + 2.12], [b, z + 2]], y - 0.04, y + 0.04, PR.steel);
  }
  for (const x of [-leg, leg]) for (let z = 0.4; z + 2 <= floor; z += 2.2) {
    for (const [a, b] of [[-leg, leg], [leg, -leg]]) s.prism([[a, z], [a, z + 0.12], [b, z + 2.12], [b, z + 2]], x - 0.04, x + 0.04, PR.steel, 'body', 'x');
  }
  // The floor and catwalk, its rail; the cab: solid to the sills, glass all around, the roof.
  s.box(-hw, hw, -hw, hw, floor - 0.2, floor, PR.gray);
  for (const [a, b, c, d] of [[-hw, hw, -hw, -hw + 0.05], [-hw, hw, hw - 0.05, hw], [-hw, -hw + 0.05, -hw, hw], [hw - 0.05, hw, -hw, hw]]) {
    s.box(a, b, c, d, floor + 1.0, floor + 1.06, PR.steel);
    s.box(a, b, c, d, floor + 0.5, floor + 0.54, PR.steel);
  }
  for (const x of [-hw, hw]) for (const y of [-hw, hw]) s.box(x - 0.04, x + 0.04, y - 0.04, y + 0.04, floor, floor + 1.06, PR.steel);
  s.box(-cab, cab, -cab, cab, floor, floor + 1.0, PR.tan);
  s.box(-cab + 0.05, cab - 0.05, -cab + 0.05, cab - 0.05, floor + 1.0, top, C.lit, 'lit');
  for (const x of [-cab, cab]) for (const y of [-cab, cab, 0]) s.box(x - 0.05, x + 0.05, y - 0.05, y + 0.05, floor + 1.0, top, PR.steel);
  s.box(-cab - 0.35, cab + 0.35, -cab - 0.35, cab + 0.35, top, top + 0.2, PR.white, 'roof');
  // The ladder up the back (-X), the searchlight on the roof.
  for (const y of [-0.25, 0.25]) s.box(-hw - 0.32, -hw - 0.26, y - 0.03, y + 0.03, 0, floor, PR.steel);
  for (let z = 0.35; z < floor; z += 0.35) s.box(-hw - 0.32, -hw - 0.26, -0.25, 0.25, z, z + 0.04, PR.steel);
  s.lathe([[top + 0.2, 0.1], [top + 0.55, 0.1]], 0, 0, 6, PR.dark, 'roof');
  s.box(-0.12, 0.3, -0.18, 0.18, top + 0.55, top + 0.85, PR.dark, 'roof');
  s.box(0.3, 0.34, -0.15, 0.15, top + 0.58, top + 0.82, '#f2eccc', 'lit');
  return s;
}
