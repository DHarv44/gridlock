// A fixture's own frame for dressing it (render/fixtureStock.ts): `u` along its length, `v` in from
// its front edge (the side people use), so contents are laid out once whichever way it stands.
import type { Rect } from '../../shared/math';
import type { Prop } from '../../shared/world/interiors';
import { backOf } from '../../shared/world/seats';

export interface Frame {
  /** Length along the fixture and depth from front to back (m). */
  L: number; D: number;
  /** A rect in the fixture's frame (u along, v in from the front) as a rect over the map. */
  at(u0: number, u1: number, v0: number, v1: number): Rect;
  /** Whether its back is against a wall of the room (else people use both sides). */
  walled: boolean;
}

/** A box of contents: rect over the map, from `y` up `h`. */
export type Add = (r: Rect, y: number, h: number, color: string) => void;

/** The frame of `p` in `room`, its front away from the wall it's nearest; `front` overrides which
 *  side is the front (a unit vector along its short axis). */
export function frameOf(p: Prop, room: Rect, front?: { x: number; y: number }): Frame {
  const r = p.rect, horiz = r.x1 - r.x0 >= r.y1 - r.y0;
  const b = backOf(p, room);
  const f = front ?? { x: -b.x, y: -b.y };
  const L = horiz ? r.x1 - r.x0 : r.y1 - r.y0, D = horiz ? r.y1 - r.y0 : r.x1 - r.x0;
  const gap = b.x > 0 ? room.x1 - r.x1 : b.x < 0 ? r.x0 - room.x0 : b.y > 0 ? room.y1 - r.y1 : r.y0 - room.y0;
  const at = (u0: number, u1: number, v0: number, v1: number): Rect => {
    if (horiz) {
      const y0 = f.y <= 0 ? r.y0 + v0 : r.y1 - v1, y1 = f.y <= 0 ? r.y0 + v1 : r.y1 - v0;
      return { x0: r.x0 + u0, x1: r.x0 + u1, y0, y1 };
    }
    const x0 = f.x <= 0 ? r.x0 + v0 : r.x1 - v1, x1 = f.x <= 0 ? r.x0 + v1 : r.x1 - v0;
    return { x0, x1, y0: r.y0 + u0, y1: r.y0 + u1 };
  };
  return { L, D, at, walled: gap < 0.35 };
}

/** The point of the fixture's length nearest (x, y), as `u`. */
export function uNearest(p: Prop, x: number, y: number): number {
  const r = p.rect, horiz = r.x1 - r.x0 >= r.y1 - r.y0;
  return horiz ? Math.max(0, Math.min(r.x1 - r.x0, x - r.x0)) : Math.max(0, Math.min(r.y1 - r.y0, y - r.y0));
}

/** The unit vector along `p`'s short axis toward (x, y). */
export function sideToward(p: Prop, x: number, y: number): { x: number; y: number } {
  const r = p.rect, horiz = r.x1 - r.x0 >= r.y1 - r.y0;
  return horiz ? { x: 0, y: y < (r.y0 + r.y1) / 2 ? -1 : 1 } : { x: x < (r.x0 + r.x1) / 2 ? -1 : 1, y: 0 };
}
