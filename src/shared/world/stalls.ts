// A market stall on a town square (world/squareLayout.ts lays out where they stand, world/market.ts
// says when): a trestle table across its front under a canvas awning on four poles, its holder
// behind the table, crates at the back. Facing `angle` (its front, onto the walk); `v` which of the
// pack's looks (art/market_pieces.py). Only the table is solid: you can step round its ends.
import type { Box2 } from './shapes';

export interface Stall { x: number; y: number; angle: number; v: number }

/** Along its front, front to back, the table's depth (m). */
export const STALL_W = 3, STALL_D = 2.2, TABLE_D = 0.8;
/** How many looks a stall comes in (art/market_pieces.py market_stall_0..). */
export const STALL_LOOKS = 3;

/** Its table, solid. (Stalls face along the axes: their walks run along them.) */
export function stallBox(s: Stall): Box2 {
  const fx = Math.round(Math.cos(s.angle)), fy = Math.round(Math.sin(s.angle));
  const mid = STALL_D / 2 - TABLE_D / 2, cx = s.x + fx * mid, cy = s.y + fy * mid;
  const hw = (fx ? TABLE_D : STALL_W) / 2, hh = (fx ? STALL_W : TABLE_D) / 2;
  return { x0: cx - hw, x1: cx + hw, y0: cy - hh, y1: cy + hh, h: 0.9 };
}

/** Where its holder stands, behind the table, facing out. */
export function stallKeeper(s: Stall): { x: number; y: number; angle: number } {
  return { x: s.x - Math.cos(s.angle) * 0.2, y: s.y - Math.sin(s.angle) * 0.2, angle: s.angle };
}
