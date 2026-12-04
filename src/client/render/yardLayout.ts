// Where a house's yard puts things (street audit B3), shared by the ground paint (lotPaint.ts), the
// 3D pieces standing on it (buildingDetail.ts: hedges, a pool's coping) and the kerb (kerbs.ts: it
// drops where a driveway crosses it). Only a modern town's yards (lot use 'yard') have them.
import { Rng } from '../../shared/rng';
import { type Lot, SIDEWALK_W } from '../../shared/world/cityTypes';

export type R = { x0: number; y0: number; x1: number; y1: number };

/** The driveway: a strip 3.5 m wide from the house's front corner across the front yard and the
 *  pavement to the road (null: no house, or the lot doesn't face a street). */
export function yardDrive(lot: Lot): R | null {
  const b = lot.building?.rect, r = lot.rect, s = SIDEWALK_W;
  if (!b) return null;
  switch (lot.front) {
    case 0: return { x0: b.x0 + 0.5, x1: b.x0 + 4, y0: r.y0 - s, y1: b.y0 };
    case 2: return { x0: b.x0 + 0.5, x1: b.x0 + 4, y0: b.y1, y1: r.y1 + s };
    case 1: return { x0: b.x1, x1: r.x1 + s, y0: b.y0 + 0.5, y1: b.y0 + 4 };
    case 3: return { x0: r.x0 - s, x1: b.x0, y0: b.y0 + 0.5, y1: b.y0 + 4 };
    default: return null;
  }
}

/** The strip behind a house (away from the street), inset by `m`. */
export function behind(lot: Lot, b: R, m: number): R {
  const r = lot.rect;
  return lot.front === 0 ? { x0: r.x0 + m, x1: r.x1 - m, y0: b.y1 + m, y1: r.y1 - m }
    : lot.front === 2 ? { x0: r.x0 + m, x1: r.x1 - m, y0: r.y0 + m, y1: b.y0 - m }
    : lot.front === 3 ? { x0: b.x1 + m, x1: r.x1 - m, y0: r.y0 + m, y1: r.y1 - m }
    : { x0: r.x0 + m, x1: b.x0 - m, y0: r.y0 + m, y1: r.y1 - m };
}

/** What's behind the house: a pool (its water), a patio, or neither. Fixed per lot. */
export function yardBack(lot: Lot): { pool?: R; patio?: R } {
  const b = lot.building?.rect;
  if (!b) return {};
  const rng = new Rng(lot.id * 131 + 5);
  const back = behind(lot, b, 1);
  const w = back.x1 - back.x0, h = back.y1 - back.y0;
  if (w < 6 || h < 6) return {};
  if (rng.chance(0.35)) {
    const pw = Math.min(w - 2, rng.range(5, 8)), ph = Math.min(h - 2, rng.range(3.5, 5));
    const x = back.x0 + (w - pw) / 2, y = back.y0 + (h - ph) / 2;
    return { pool: { x0: x, y0: y, x1: x + pw, y1: y + ph } };
  }
  if (rng.chance(0.5)) return { patio: { x0: back.x0, y0: back.y0, x1: back.x0 + Math.min(w, 5), y1: back.y0 + Math.min(h, 4) } };
  return {};
}

/** The pool's coping: this wide (m) round the water, standing this high. */
export const COPING = 0.8, COPING_H = 0.08;

/** The hedges round a yard: along its sides and back, the front left open (the path and the drive
 *  come in there). Each is a run along one edge, `t` thick, inset from the lot line. */
export function yardHedges(lot: Lot): R[] {
  const r = lot.rect, t = 0.6, out: R[] = [];
  const n: R = { x0: r.x0, x1: r.x1, y0: r.y0, y1: r.y0 + t }, s: R = { x0: r.x0, x1: r.x1, y0: r.y1 - t, y1: r.y1 };
  const w: R = { x0: r.x0, x1: r.x0 + t, y0: r.y0 + t, y1: r.y1 - t }, e: R = { x0: r.x1 - t, x1: r.x1, y0: r.y0 + t, y1: r.y1 - t };
  // The front's edge stays open; the sides run on to the front corners.
  if (lot.front !== 0) out.push(n);
  if (lot.front !== 2) out.push(s);
  if (lot.front !== 3) out.push(lot.front === 0 ? { ...w, y0: r.y0 } : lot.front === 2 ? { ...w, y1: r.y1 } : w);
  if (lot.front !== 1) out.push(lot.front === 0 ? { ...e, y0: r.y0 } : lot.front === 2 ? { ...e, y1: r.y1 } : e);
  return out;
}
