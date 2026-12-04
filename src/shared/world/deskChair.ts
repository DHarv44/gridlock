// A desk's swivel chair, pulled up to the middle of the side whoever works it sits on (the side a
// stool or chair already is, else toward the way in, else away from the wall), where there's floor
// for it. Shared: the client draws it (render/fixtureTops.ts) and anyone can sit on it
// (world/seats.ts), so it's in the same place for both. A desk with its own chair or stool pulled
// up gets none.
import type { Rect } from '../math';
import { type Frame, frameOf, sideToward } from './fixtureFrame';
import type { Prop } from './interiors';

/** An office chair's seat height at a desk; a counter-height chair's, at a standing-height desk (a
 *  nurses' station) (m). */
export const DESK_SEAT_H = 0.46, COUNTER_SEAT_H = 0.65;

/** The seat height of the chair pulled up to a desk this high. */
export const deskSeatH = (p: Prop): number => (p.h >= 0.88 ? COUNTER_SEAT_H : DESK_SEAT_H);

const overlaps = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
const inside = (a: Rect, room: Rect) => a.x0 >= room.x0 && a.x1 <= room.x1 && a.y0 >= room.y0 && a.y1 <= room.y1;

export interface DeskSide {
  /** The desk's frame, its front the side whoever works it sits at. */
  f: Frame;
  /** The chair's seat, its front edge just short of the desk's so knees go under (null: none, or no room). */
  chair: Rect | null;
  /** Where the seat's middle is in the frame (`u` along, `v` in from the front: negative, out in the room). */
  u: number; v: number;
}

/** Which side of a desk is worked from and its chair (`way`: the room's way in, for a desk out in the floor). */
export function deskSide(p: Prop, room: Rect, props: Prop[], way?: { x: number; y: number }): DeskSide {
  const near = { x0: p.rect.x0 - 1, y0: p.rect.y0 - 1, x1: p.rect.x1 + 1, y1: p.rect.y1 + 1 };
  const seat = props.find((q) => (q.kind === 'stool' || q.kind === 'seat') && overlaps(q.rect, near));
  const at = seat ? { x: (seat.rect.x0 + seat.rect.x1) / 2, y: (seat.rect.y0 + seat.rect.y1) / 2 } : way && !frameOf(p, room).walled ? way : undefined;
  const f = frameOf(p, room, at ? sideToward(p, at.x, at.y) : undefined);
  const u = f.L / 2, v = -0.27;
  if (seat) return { f, chair: null, u, v };
  // The seat 0.5 deep, its front 4 cm short of the desk; the back behind it.
  const chair = f.at(u - 0.26, u + 0.26, -0.6, -0.04);
  const ok = inside(chair, room) && !props.some((q) => q !== p && overlaps(q.rect, chair));
  return { f, chair: ok ? chair : null, u, v };
}
