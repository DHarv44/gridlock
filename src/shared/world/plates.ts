// How many storeys a building has and the floor plate of each: worked out from the blocks it's drawn
// as (world/massing.ts) so the floors you walk are the floors the facade shows. A storey is there
// when its row of windows is (render/buildingMaterial.ts: a row needs 0.88 of a storey above its
// floor plus a 15 cm coping); a house's rows are 2.8 m apart under its pitched roof. A tower's upper
// floors step in to its shaft and then its top; a block of two heights keeps its upper floors over
// the taller half. Plates are in the walk-in frame (world/interiors.ts: `a` across the frontage, `d`
// in from the front wall), inside faces.
import type { Rect } from '../math';
import type { Building } from './cityTypes';
import { FLOOR_H, MAX_FLOORS } from './levels';
import type { Mass } from './massing';

export interface Plate { a0: number; a1: number; d0: number; d1: number }

const T = 0.3;
/** A house's storeys under its roof (the facade's rows). */
const HOUSE_ROW = 2.8;
/** The least floor worth having: a stairwell and its landing, a corridor, a room. */
const MIN_W = 5.4, MIN_D = 5.4;

/** How high a storey's row of windows needs the wall to go (from the storey's floor). */
const rowTop = (house: boolean) => (house ? 0.88 * HOUSE_ROW : 0.88 * FLOOR_H) + 0.15;

/** Storeys a building's facade shows, the ground floor among them. */
export function storeysOf(b: Building, masses: Mass[]): number {
  const house = b.kind === 'house', row = house ? HOUSE_ROW : FLOOR_H;
  const top = Math.max(...masses.map((m) => m.h));
  return Math.max(1, Math.floor((top - rowTop(house)) / row) + 1);
}

/** A local frame's way back from the map (world/interiors.ts frame: `point(a, d)` is the map point). */
export function localOf(point: (a: number, d: number) => { x: number; y: number }) {
  const o = point(0, 0), pa = point(1, 0), pd = point(0, 1);
  const ua = { x: pa.x - o.x, y: pa.y - o.y }, ud = { x: pd.x - o.x, y: pd.y - o.y };
  return (r: Rect): Plate => {
    const as = [r.x0, r.x1].flatMap((x) => [r.y0, r.y1].map((y) => (x - o.x) * ua.x + (y - o.y) * ua.y));
    const ds = [r.x0, r.x1].flatMap((x) => [r.y0, r.y1].map((y) => (x - o.x) * ud.x + (y - o.y) * ud.y));
    return { a0: Math.min(...as), a1: Math.max(...as), d0: Math.min(...ds), d1: Math.max(...ds) };
  };
}

/** The plate of every floor above the ground (index f - 1), inside faces, in the walk-in frame;
 *  as many as the facade shows and the collision world has strips for, each big enough to use. */
export function platesOf(b: Building, masses: Mass[], local: (r: Rect) => Plate): Plate[] {
  if (b.obb) return [];
  const house = b.kind === 'house', row = house ? HOUSE_ROW : FLOOR_H;
  const n = Math.min(MAX_FLOORS, storeysOf(b, masses) - 1);
  const out: Plate[] = [];
  for (let f = 1; f <= n; f++) {
    const up = masses.filter((m) => m.h >= f * row + rowTop(house)).map((m) => local(m.r));
    if (!up.length) break;
    const p = {
      a0: Math.min(...up.map((q) => q.a0)) + T, a1: Math.max(...up.map((q) => q.a1)) - T,
      d0: Math.min(...up.map((q) => q.d0)) + T, d1: Math.max(...up.map((q) => q.d1)) - T,
    };
    if (p.a1 - p.a0 < MIN_W || p.d1 - p.d0 < MIN_D) break;
    out.push(p);
  }
  return out;
}

/** The part every plate shares (the top one sits inside the rest): where the stairs go. */
export function corePlate(plates: Plate[]): Plate | null {
  if (!plates.length) return null;
  return {
    a0: Math.max(...plates.map((p) => p.a0)), a1: Math.min(...plates.map((p) => p.a1)),
    d0: Math.max(...plates.map((p) => p.d0)), d1: Math.min(...plates.map((p) => p.d1)),
  };
}
