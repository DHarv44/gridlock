// A civic building's front (ServiceSpec.front 'portico'): stone steps up off the sidewalk to a
// landing along the front wall, a row of columns at the landing's edge carrying an entablature and a
// pediment against the wall. The building is set back to make room (placegen.ts), so it all stands
// on its own lot. The columns are solid (obstacles of kind 'portico'); the steps are walked over.
// The middle bay between the columns is the door's, centered on it. Shared: world generation and the
// renderer (render/civicView.ts) both lay it out from here, so the solid columns are the drawn ones.
import { type Rect, rectH, rectW } from '../math';
import { DIR_VEC, Dir, type Lot, type Obstacle } from './cityTypes';

/** Out from the front wall: the landing's edge (the columns' line just inside it), the steps' foot. */
export const LANDING_D = 2.6;
export const PORTICO_D = 3.8;
/** A column's line out from the wall, its shaft's diameter at the foot. */
export const COLUMN_OUT = 2.15;
export const COLUMN_D = 0.7;
/** The widest a portico runs along the front (m): a grand one, not a whole terrace. */
const MAX_W = 16;
/** The building rises at least this high behind it (the pediment's apex is at 8.6 m). */
export const PORTICO_MIN_H = 9.5;

export interface Portico {
  /** The middle of its foot on the front wall; `angle` the way it faces (out, onto the street). */
  x: number; y: number; angle: number;
  /** Along the front (m). */
  w: number;
  columns: { x: number; y: number }[];
}

const along = (lot: Lot) => lot.front === Dir.N || lot.front === Dir.S;

/** The free strip between the building's front wall and the lot's street edge. */
export function frontStrip(lot: Lot): number {
  const b = lot.building!.rect, r = lot.rect;
  switch (lot.front) {
    case Dir.N: return b.y0 - r.y0;
    case Dir.S: return r.y1 - b.y1;
    case Dir.W: return b.x0 - r.x0;
    default: return r.x1 - b.x1;
  }
}

/** The building with its front set back to leave the portico room, or null if too little is left
 *  behind it for `minDepth` (an interior plan's). */
export function porticoRecess(lot: Lot, minDepth: number): Rect | null {
  if (!lot.building || lot.front < 0) return null;
  const cut = Math.max(0, PORTICO_D + 0.2 - frontStrip(lot)), b = { ...lot.building.rect };
  switch (lot.front) {
    case Dir.N: b.y0 += cut; break;
    case Dir.S: b.y1 -= cut; break;
    case Dir.W: b.x0 += cut; break;
    default: b.x1 -= cut;
  }
  const depth = along(lot) ? rectH(b) : rectW(b), width = along(lot) ? rectW(b) : rectH(b);
  return depth >= minDepth && width >= 9 ? b : null;
}

/** Its layout on a lot whose building has been set back for it. */
export function porticoOf(lot: Lot): Portico {
  const b = lot.building!.rect, f = lot.front as Dir, [dx, dy] = DIR_VEC[f];
  const ns = along(lot), span = ns ? rectW(b) : rectH(b);
  const w = Math.min(MAX_W, span - 1.2);
  const x = dx > 0 ? b.x1 : dx < 0 ? b.x0 : (b.x0 + b.x1) / 2;
  const y = dy > 0 ? b.y1 : dy < 0 ? b.y0 : (b.y0 + b.y1) / 2;
  // An even number of columns, about 3 m apart, so a bay's in the middle on the door.
  const n = Math.max(4, Math.min(8, 2 * Math.round(w / 6))), inner = w - 0.8, step = inner / (n - 1);
  const columns: { x: number; y: number }[] = [];
  for (let k = 0; k < n; k++) {
    const s = -inner / 2 + k * step;
    columns.push({ x: x + dx * COLUMN_OUT + (ns ? s : 0), y: y + dy * COLUMN_OUT + (ns ? 0 : s) });
  }
  return { x, y, angle: Math.atan2(dy, dx), w, columns };
}

/** Its columns, solid. */
export function porticoObstacles(p: Portico): Obstacle[] {
  const h = COLUMN_D / 2;
  return p.columns.map((c) => ({ rect: { x0: c.x - h, x1: c.x + h, y0: c.y - h, y1: c.y + h }, h: 6.3, color: '#d8d2c4', kind: 'portico' as const }));
}
