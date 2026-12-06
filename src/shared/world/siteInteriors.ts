// Ground floors for the generated country and civic buildings (docs/ARTIST-3.md), laid out like the
// plain buildings' (world/genericInteriors.ts) in the walk-in frame: `a` across the front, `d` in from
// the front wall, the door in the middle of the front.
//   cells      a cellblock (world/walledSite.ts halls): the day room up the middle, ten cells a side
//              behind bar fronts, the upper tier over them (its floor, walkway and rail drawn high),
//              the stairs up at both ends, the guard's desk by the door, steel tables
//   mess       a mess hall: the kitchen across the back behind the serving line, long tables
//   sale       a sale barn (world/reserveSite.ts): the lobby (the clerk's window, the cafe), the
//              stands rising toward the front, the sale ring, the auctioneer's block at the back
//   plant      a packing plant: the office along the front, the floor of steel tables and belts, the
//              cold room across the back
//   orphanage  a children's home: the hall and the office, the common room, the dining room's long
//              tables, a dormitory of bunks
// The sizes follow Artist 3's models of the same buildings (art/prison_cellblock.py, prison_halls.py,
// auction_barn.py). Arithmetic only.
import type { Kit, Place } from './genericInteriors';
import type { Spot } from './interiors';

export type SiteLayout = 'cells' | 'mess' | 'sale' | 'plant' | 'orphanage';
export const SITE_LAYOUTS: SiteLayout[] = ['cells', 'mess', 'sale', 'plant', 'orphanage'];

interface Help {
  prop: Place;
  free(a0: number, a1: number, d0: number, d1: number): boolean;
  clear: [number, number, number, number][];
  across(d: number, gaps: number[]): void;
  along(a: number, d0: number, d1: number, gap?: number): void;
  inside: Spot;
}
type Out = { counter: Spot; clerk: Spot; wallH?: number };

const STEEL = '#9ea4a8', SAWDUST = '#b8955e', TIER = '#7a6a52';

export function furnishSite(layout: SiteLayout, k: Kit, h: Help): Out {
  switch (layout) {
    case 'cells': return cells(k, h);
    case 'mess': return mess(k, h);
    case 'sale': return sale(k, h);
    case 'plant': return plant(k, h);
    default: return orphanage(k, h);
  }
}

/** The upper tier's floor and the walkway, at `z`; its rail along the walkway's edge at `edge`. */
const UP = 3.2, CELL = 2.5, CELL_D = 3.5, WALK = 1.5;

function cells(k: Kit, h: Help): Out {
  const { prop } = h, mid = (k.ia0 + k.ia1) / 2;
  const n = Math.max(1, Math.min(10, Math.floor((k.iD - 12) / CELL)));
  const d0 = (k.iD + 0.3 - n * CELL) / 2, d1 = d0 + n * CELL;
  for (const side of [-1, 1]) {
    // The cells' back is the outside wall; their bar fronts face the day room.
    const back = side < 0 ? k.ia0 : k.ia1, front = back - side * CELL_D;
    const [c0, c1] = side < 0 ? [back, front] : [front, back];
    for (let j = 0; j <= n; j++) { const d = d0 + j * CELL; k.wall(c0, c1, d - 0.08, d + 0.08, UP * 2 + 0.4); }
    // The upper tier's floor over the cells and the walkway; its rail on the walkway's edge.
    const edge = front - side * WALK, [w0, w1] = side < 0 ? [back, edge] : [edge, back];
    prop('gallery', w0, w1, d0 - 0.1, d1 + 0.1, 0.22, { on: UP - 0.22, color: '#8f8a80' });
    const [r0, r1] = side < 0 ? [edge - 0.06, edge] : [edge, edge + 0.06];
    prop('bars', r0, r1, d0 - 0.1, d1 + 0.1, 1.05, { on: UP, color: '#5d6a62' });
    for (let j = 0; j < n; j++) {
      const a = d0 + j * CELL, b = a + CELL;
      const [f0, f1] = side < 0 ? [front - 0.06, front + 0.06] : [front - 0.06, front + 0.06];
      // The bar front, its 1 m doorway at the cell's front end (its door slid open).
      prop('bars', f0, f1, a + 0.08, a + 0.4, 2.4);
      prop('bars', f0, f1, a + 1.4, b - 0.08, 2.4);
      prop('bars', f0, f1, a + 0.08, b - 0.08, 2.6, { on: UP });
      // A bunk against the back wall, low and high; the same upstairs.
      const [s0, s1] = side < 0 ? [back + 0.05, back + 0.9] : [back - 0.9, back - 0.05];
      prop('bed', s0, s1, a + 0.3, b - 0.15, 0.5);
      prop('bed', s0, s1, a + 0.3, b - 0.15, 0.3, { on: 1.3 });
      prop('bed', s0, s1, a + 0.3, b - 0.15, 0.5, { on: UP });
    }
    // The stairs up to the walkway at each end of the tier, along the bar fronts.
    for (const [top, dir] of [[d0, -1], [d1, 1]] as const) {
      const [a0, a1] = side < 0 ? [front + 0.1, edge] : [edge, front - 0.1];
      for (let s = 0; s < 14; s++) {
        const z = UP * (s + 1) / 15, d = top + dir * (14 - s) * 0.26;
        prop('gallery', a0, a1, Math.min(d, d - dir * 0.26), Math.max(d, d - dir * 0.26), 0.08, { on: z - 0.08, color: '#6f7a72' });
      }
    }
  }
  // The guard's desk by the door; steel tables bolted down the day room with their stools.
  prop('desk', k.ia1 - CELL_D - 0.2 - 1.6, k.ia1 - CELL_D - 0.2, 1.6, 2.3, 0.78);
  for (let d = d0 + 2.5; d + 1 <= d1 - 2; d += 5.5) {
    prop('table', mid - 0.6, mid + 0.6, d, d + 0.9, 0.76, { color: STEEL });
    for (const [s0, s1] of [[mid - 1.05, mid - 0.7], [mid + 0.7, mid + 1.05]]) for (const e of [d + 0.05, d + 0.5]) prop('stool', s0, s1, e, e + 0.35, 0.46, { color: STEEL });
  }
  const desk = k.at(k.ia1 - CELL_D - 1.0, 2.9, k.inward);
  return { counter: desk, clerk: k.at(k.ia1 - CELL_D - 1.0, 1.2, k.front + Math.PI), wallH: UP * 2 + 0.6 };
}

function mess(k: Kit, h: Help): Out {
  const { prop } = h, mid = (k.ia0 + k.ia1) / 2;
  // The kitchen across the back behind the serving line, the staff's way through at one end.
  const line = Math.max(5, k.iD - 4.2), gap = k.ia1 - 1.3;
  prop('counter', k.ia0 + 0.6, gap - 0.7, line - 0.35, line + 0.35, 0.95, { color: STEEL });
  h.clear.push([gap - 1, gap + 1, line - 1, line + 1]);
  prop('stove', k.ia0 + 1.5, k.ia1 - 4, k.iD - 0.8, k.iD - 0.05, 0.92);
  prop('counter', k.ia0 + 0.05, k.ia0 + 1.6, k.iD - 2.4, k.iD - 0.05, 2.2, { color: '#d9dcdc' });
  for (const a of [mid - 2.6, mid + 0.6]) prop('prep', a, a + 2, line + 1.3, line + 2.1, 0.9);
  // Long tables across the floor, benches both sides, an aisle up from the door.
  for (let d = 2.2; d + 1.6 <= line - 1.4; d += 2.6) for (const [a0, a1] of [[k.ia0 + 0.8, k.doorA - 1.2], [k.doorA + 1.2, k.ia1 - 0.8]]) {
    if (a1 - a0 < 2) continue;
    prop('table', a0, a1, d + 0.45, d + 1.15, 0.76, { color: STEEL });
    prop('bench', a0, a1, d, d + 0.35, 0.45, { color: STEEL });
    prop('bench', a0, a1, d + 1.25, d + 1.6, 0.45, { color: STEEL });
  }
  return { counter: k.at(mid, line - 0.9, k.inward), clerk: k.at(mid, line + 0.8, k.front), wallH: 4.2 };
}

function sale(k: Kit, h: Help): Out {
  const { prop } = h, mid = (k.ia0 + k.ia1) / 2, W = k.ia1 - k.ia0;
  // The lobby across the front: the clerk's window on one side, the cafe's counter and tables on
  // the other; doorways at its ends into the stands.
  const lobby = Math.min(5.5, k.iD * 0.18);
  h.across(lobby, [k.ia0 + 1.4, k.ia1 - 1.4]);
  prop('counter', k.ia1 - 6, k.ia1 - 2.6, 0.3, 1.0, 1.05);
  prop('counter', k.ia0 + 0.3, k.ia0 + 4.5, lobby - 1.0, lobby - 0.3, 1.0);
  for (const a of [k.ia0 + 6.5, mid + 1.5]) {
    prop('table', a, a + 0.8, 2.2, 3.0, 0.76);
    for (const e of [a - 0.45, a + 0.8]) prop('stool', e, e + 0.4, 2.4, 2.8, 0.46);
  }
  // The stands: seven rows of benches rising toward the front, looking down on the ring.
  const rows = 7, step = 0.95, s0 = lobby + 0.4;
  for (let r = 0; r < rows; r++) {
    const d = s0 + r * step, z = (rows - r) * 0.42;
    prop('stage', k.ia0 + 1.6, k.ia1 - 1.6, d, d + step, z, { color: TIER });
    prop('bench', k.ia0 + 1.8, k.ia1 - 1.8, d + 0.3, d + 0.7, 0.45, { on: z, color: '#8a6a44' });
  }
  // The ring: sawdust inside a pipe fence, a gate at each end; the cattle's passages to the back.
  const r0 = s0 + rows * step + 0.6, r1 = Math.min(k.iD - 4.2, r0 + Math.min(12, W * 0.5));
  const ra = mid - Math.min(6, W * 0.25), rb = mid + Math.min(6, W * 0.25);
  prop('stage', ra, rb, r0, r1, 0.04, { color: SAWDUST });
  prop('bars', ra, rb, r0 - 0.08, r0, 1.5, { color: '#7c8488' });
  for (const a of [ra, rb - 0.08]) {
    prop('bars', a, a + 0.08, r0, (r0 + r1) / 2 - 1.5, 1.5, { color: '#7c8488' });
    prop('bars', a, a + 0.08, (r0 + r1) / 2 + 1.5, r1, 1.5, { color: '#7c8488' });
  }
  prop('bars', ra, rb, r1, r1 + 0.08, 1.5, { color: '#7c8488' });
  // The auctioneer's block, raised against the back wall, the desk on it.
  prop('stage', mid - 3, mid + 3, k.iD - 3.2, k.iD - 0.05, 1.2, { color: TIER });
  prop('desk', mid - 1.6, mid + 1.6, k.iD - 2.6, k.iD - 1.9, 0.8, { on: 1.2 });
  for (const a of [ra - 2.4, rb + 0.6]) prop('bars', a, a + 1.8, k.iD - 0.3, k.iD - 0.22, 1.5, { color: '#7c8488' });
  return { counter: k.at(k.ia1 - 4.3, 1.6, k.inward), clerk: k.at(k.ia1 - 4.3, 0.6, k.front), wallH: 5.4 };
}

function plant(k: Kit, h: Help): Out {
  const { prop } = h;
  // The office along the front, its window desks; the doorway through to the floor.
  const office = 5;
  h.across(office, [k.doorA + 3]);
  for (let a = k.ia0 + 0.8; a + 1.4 <= k.ia1 - 0.8; a += 3.2) if (Math.abs(a + 0.7 - k.doorA) > 2) prop('desk', a, a + 1.4, 1.0, 1.7, 0.76);
  // The cold room across the back, its doorway in the middle; racks inside.
  const cold = k.iD - 7;
  h.across(cold, [(k.ia0 + k.ia1) / 2]);
  for (let a = k.ia0 + 0.5; a + 1 <= k.ia1 - 0.5; a += 2.6) if (Math.abs(a + 0.5 - (k.ia0 + k.ia1) / 2) > 2) prop('rack', a, a + 1, cold + 1.2, k.iD - 0.5, 2.2, { color: STEEL });
  // The floor: belts down it, steel tables either side, sinks on the side walls.
  for (let a = k.ia0 + 4; a + 1 <= k.ia1 - 4; a += 7) {
    prop('belt', a, a + 0.9, office + 2.5, cold - 2.5, 0.9);
    for (const t of [a - 1.6, a + 1.5]) for (let d = office + 3; d + 1.8 <= cold - 3; d += 3.4) prop('prep', t, t + 1, d, d + 1.8, 0.9);
  }
  for (const [a0, a1] of [[k.ia0 + 0.05, k.ia0 + 0.7], [k.ia1 - 0.7, k.ia1 - 0.05]]) prop('counter', a0, a1, office + 2, office + 6, 0.92, { color: STEEL });
  return { counter: k.at(k.doorA - 2, 2.4, k.inward), clerk: k.at(k.doorA - 2, 1.4, k.front), wallH: 5.6 };
}

function orphanage(k: Kit, h: Help): Out {
  const { prop } = h, W = k.ia1 - k.ia0;
  // The front: the office on one side (a wall and its door off the hall), the hall, the common room.
  const split = Math.min(4.8, k.iD * 0.45), officeW = Math.min(5, W * 0.25);
  const left = k.doorA > (k.ia0 + k.ia1) / 2;
  const oa = left ? k.ia0 + officeW : k.ia1 - officeW;
  h.along(oa, 0.3, split, split / 2 + 0.6);
  const [o0, o1] = left ? [k.ia0, oa] : [oa, k.ia1];
  prop('desk', o0 + 0.8, o1 - 0.8, 1.0, 1.75, 0.78);
  prop('shelf', o0 + 0.1, o1 - 0.1, split - 0.45, split - 0.05, 1.6);
  // The common room beyond the hall: worn couches facing the TV, a rug.
  const [c0, c1] = left ? [k.doorA + 1.6, k.ia1] : [k.ia0, k.doorA - 1.6];
  if (c1 - c0 > 3.5) {
    prop('couch', c0 + 0.5, c1 - 1.4, split - 1.1, split - 0.25, 0.8, { color: '#6d6248' });
    prop('couch', left ? c1 - 0.95 : c0 + 0.05, left ? c1 - 0.05 : c0 + 0.95, 1.0, split - 1.4, 0.8, { color: '#5b6a74' });
    prop('shelf', c0 + 1.2, c1 - 2.2, 0.35, 0.8, 1.1);
    prop('table', c0 + 1.6, c1 - 2.6, 1.6, 2.3, 0.42);
  }
  // Behind: the dining room on the office's side, the dormitory on the other.
  if (k.iD - split < 4) return { counter: k.at((o0 + o1) / 2, 2.3, k.inward), clerk: k.at((o0 + o1) / 2, 0.7, k.front) };
  const mid = (k.ia0 + k.ia1) / 2;
  h.across(split, [k.doorA]);
  h.along(mid + (left ? -0.8 : 0.8), split + 0.15, k.iD, (split + k.iD) / 2);
  const [dn0, dn1] = left ? [k.ia0, mid - 1] : [mid + 1, k.ia1], [dm0, dm1] = left ? [mid - 0.6, k.ia1] : [k.ia0, mid + 0.6];
  for (let d = split + 1.2; d + 1.5 <= k.iD - 0.4; d += 2.4) {
    prop('table', dn0 + 0.8, dn1 - 0.8, d + 0.4, d + 1.1, 0.76, { color: '#8a6a44' });
    prop('bench', dn0 + 0.8, dn1 - 0.8, d, d + 0.32, 0.45);
    prop('bench', dn0 + 0.8, dn1 - 0.8, d + 1.18, d + 1.5, 0.45);
  }
  // Bunks along the dormitory's back wall and its far side, low and high.
  for (let a = dm0 + 0.4; a + 0.95 <= dm1 - 0.3; a += 1.35) {
    prop('bed', a, a + 0.95, k.iD - 2.05, k.iD - 0.05, 0.5, { color: '#5a6d8a' });
    prop('bed', a, a + 0.95, k.iD - 2.05, k.iD - 0.05, 0.3, { on: 1.35, color: '#7a5a6a' });
  }
  return { counter: k.at((o0 + o1) / 2, 2.3, k.inward), clerk: k.at((o0 + o1) / 2, 0.7, k.front) };
}
