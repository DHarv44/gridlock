// Grounds: a service laid out in the open, fenced off one end of a park (VERBS site 'grounds'): a
// zoo. A railing round it with the gate on the street, a promenade in from the gate, and a fenced
// pen an exhibit along either side of it (ServiceSpec.exhibits). Runs on server and clients, so
// arithmetic only, no randomness of its own.
import { type Rect, rectH, rectW } from '../math';
import type { ServiceSpec } from '../packs/types';
import { Dir, type Lot, type Obstacle } from './cityTypes';

/** A pen: its floor, a pool across the back if it has one, and the animals it's kept stocked with. */
export interface Pen { rect: Rect; ground: string; pool?: Rect; animal: string; count: number }

/** `place`: its City.services id; `gate`: the way in, on the street side; `paths`: the paved way
 *  in from the gate and the promenade. */
export interface Grounds { place: number; lot: number; rect: Rect; gate: { x: number; y: number }; pens: Pen[]; paths: Rect[] }

/** The most of a park it takes (m, along the street and in from it), and the least it needs. */
const MAX_L = 150, MAX_D = 92, MIN_L = 80, MIN_D = 56;
/** Perimeter railing, pen fences: thickness and height (m). */
const RAIL = { t: 0.4, h: 2.4, color: '#2f3b2f' }, PEN = { t: 0.3, h: 1.4, color: '#6b5638' };
/** The gate's width, the gap inside the railing, a pen's usual width and the walk between pens. */
const GATE = 10, MARGIN = 2.5, PEN_W = 26, WALK = 2;

const along = (lot: Lot) => rectW(lot.rect) >= rectH(lot.rect);

/** A park lot big enough for grounds. */
export function groundsFit(lot: Lot): boolean {
  const long = Math.max(rectW(lot.rect), rectH(lot.rect)), short = Math.min(rectW(lot.rect), rectH(lot.rect));
  return lot.use === 'park' && long - 8 >= MIN_L && short - 4 >= MIN_D;
}

/** Lays grounds out on a park lot, against its long side (the south or east one): their railing
 *  and pen fences go into `obstacles`. */
export function layoutGrounds(lot: Lot, spec: ServiceSpec, place: number, obstacles: Obstacle[]): Grounds {
  const R = lot.rect, ns = along(lot);
  const front = ns ? Dir.S : Dir.E;
  const long = ns ? rectW(R) : rectH(R), short = ns ? rectH(R) : rectW(R);
  const L = Math.min(long - 8, MAX_L), D = Math.min(short - 4, MAX_D), ou = (long - L) / 2;
  // Local frame: u along the street side, v in from it.
  const at = (u0: number, u1: number, v0: number, v1: number): Rect => front === Dir.S
    ? { x0: R.x0 + ou + u0, x1: R.x0 + ou + u1, y0: R.y1 - v1, y1: R.y1 - v0 }
    : { x0: R.x1 - v1, x1: R.x1 - v0, y0: R.y0 + ou + u0, y1: R.y0 + ou + u1 };
  const wall = (r: Rect, f: typeof RAIL, kind: Obstacle['kind'] = 'fence') => obstacles.push({ rect: r, h: f.h, color: f.color, kind });
  const box = (u0: number, u1: number, v0: number, v1: number, f: typeof RAIL) => {
    wall(at(u0, u1, v0, v0 + f.t), f); wall(at(u0, u1, v1 - f.t, v1), f);
    wall(at(u0, u0 + f.t, v0, v1), f); wall(at(u1 - f.t, u1, v0, v1), f);
  };
  // The railing, open at the gate, and the gateposts.
  const g0 = L / 2 - GATE / 2, g1 = L / 2 + GATE / 2;
  wall(at(0, g0, 0, RAIL.t), RAIL); wall(at(g1, L, 0, RAIL.t), RAIL);
  wall(at(0, L, D - RAIL.t, D), RAIL);
  wall(at(0, RAIL.t, 0, D), RAIL); wall(at(L - RAIL.t, L, 0, D), RAIL);
  for (const u of [g0 - 1, g1]) wall(at(u, u + 1, 0, 1), { t: 1, h: 4, color: '#8a6a4a' }, 'wall');

  // Two rows of pens, the promenade between them; the front row parts for the path from the gate.
  const P = Math.min(28, (D - 2 * MARGIN - 12) / 2);
  const rows: { u0: number; u1: number; v0: number; v1: number; back: boolean }[] = [
    { u0: MARGIN, u1: L - MARGIN, v0: D - MARGIN - P, v1: D - MARGIN, back: true },
    { u0: MARGIN, u1: g0 - 1, v0: MARGIN, v1: MARGIN + P, back: false },
    { u0: g1 + 1, u1: L - MARGIN, v0: MARGIN, v1: MARGIN + P, back: false },
  ];
  const ex = spec.exhibits ?? [];
  const pens: Pen[] = [];
  // Pens of about PEN_W; more than there are exhibits, and the row with the narrowest pens gets fewer, wider ones.
  const ks = rows.map((row) => Math.max(1, Math.round((row.u1 - row.u0) / PEN_W)));
  while (ks.reduce((a, k) => a + k, 0) > Math.max(ex.length, rows.length)) {
    let ri = -1;
    for (let r = 0; r < rows.length; r++) {
      if (ks[r] > 1 && (ri < 0 || (rows[r].u1 - rows[r].u0) / ks[r] < (rows[ri].u1 - rows[ri].u0) / ks[ri])) ri = r;
    }
    if (ri < 0) break;
    ks[ri]--;
  }
  for (const [ri, row] of rows.entries()) {
    const span = row.u1 - row.u0;
    const k = ks[ri], w = (span - WALK * (k - 1)) / k;
    for (let n = 0; n < k && ex.length; n++) {
      const u0 = row.u0 + n * (w + WALK), u1 = u0 + w;
      const e = ex[pens.length % ex.length];
      box(u0, u1, row.v0, row.v1, PEN);
      // A pool across the back: the side away from the promenade.
      const pd = P * 0.4, i = 1.2;
      const pool = e.pool ? (row.back ? at(u0 + i, u1 - i, row.v1 - i - pd, row.v1 - i) : at(u0 + i, u1 - i, row.v0 + i, row.v0 + i + pd)) : undefined;
      pens.push({ rect: at(u0 + PEN.t, u1 - PEN.t, row.v0 + PEN.t, row.v1 - PEN.t), ground: e.ground, animal: e.animal, count: e.count, ...(pool ? { pool } : {}) });
    }
  }
  const gate = at(L / 2, L / 2, 2, 2);
  const paths = [at(g0, g1, 0, MARGIN + P), at(MARGIN, L - MARGIN, MARGIN + P, D - MARGIN - P)];
  return { place, lot: lot.id, rect: at(0, L, 0, D), gate: { x: gate.x0, y: gate.y0 }, pens, paths };
}
