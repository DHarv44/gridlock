// Where people sit indoors: chairs and stools (one each), couches, booths and benches (one place
// every PLACE metres along them, against their back). Anyone can sit there: the customers a plan
// seats, or a player pressing E (server systems/seating.ts). A long seat's back is on the side
// nearest the room's wall (render/furniture.ts draws it there). Shared, so the server seats you
// where the client offers and draws the seat.
import type { Rect } from '../math';
import type { Interior, Prop, PropKind, Spot } from './interiors';

/** A seat's cushion height (m, life size), and how deep a long seat's back is. */
export const SEAT_H = 0.45, BACK = 0.24;
/** Room a person takes along a couch, booth or bench (m). */
const PLACE = 0.9;
const SITS = new Set<PropKind>(['seat', 'stool', 'couch', 'booth', 'bench']);
/** Seats along a length (backed), rather than a single chair or stool. */
export const LONG_SEAT = new Set<PropKind>(['couch', 'booth', 'bench']);

const long = (r: Rect) => r.x1 - r.x0 >= r.y1 - r.y0;

/** The way out of the room a long seat's back faces (a unit vector on x or y): toward the wall it's nearest. */
export function backOf(p: Prop, room: Rect): { x: number; y: number } {
  if (p.back) return p.back;
  const r = p.rect;
  return long(r)
    ? (r.y0 - room.y0 <= room.y1 - r.y1 ? { x: 0, y: -1 } : { x: 0, y: 1 })
    : (r.x0 - room.x0 <= room.x1 - r.x1 ? { x: -1, y: 0 } : { x: 1, y: 0 });
}

/** The nearest point of rect `r` to (x, y). */
const nearest = (r: Rect, x: number, y: number) => ({ x: Math.max(r.x0, Math.min(r.x1, x)), y: Math.max(r.y0, Math.min(r.y1, y)) });

/** Which way someone on a chair or stool faces: a chair the nearest stage, a stool the nearest bar or
 *  counter; else the middle of the room. */
function facing(i: Interior, p: Prop, x: number, y: number): number {
  const want: PropKind[] = p.kind === 'stool' ? ['bar', 'counter'] : ['stage', 'table'];
  let to = { x: (i.room.x0 + i.room.x1) / 2, y: (i.room.y0 + i.room.y1) / 2 }, bd = Infinity;
  for (const q of i.props) {
    if (!want.includes(q.kind)) continue;
    const n = nearest(q.rect, x, y), d = Math.hypot(n.x - x, n.y - y);
    if (d > 0.05 && d < bd) { bd = d; to = n; }
  }
  return Math.atan2(to.y - y, to.x - x);
}

const cache = new WeakMap<Interior, Spot[]>();

/** Every place to sit in a room: where you sit, facing out from the seat. */
export function sitSpots(i: Interior): Spot[] {
  const have = cache.get(i);
  if (have) return have;
  const out: Spot[] = [];
  for (const p of i.props) {
    if (!SITS.has(p.kind)) continue;
    const r = p.rect, mx = (r.x0 + r.x1) / 2, my = (r.y0 + r.y1) / 2;
    if (!LONG_SEAT.has(p.kind)) { out.push({ x: mx, y: my, angle: facing(i, p, mx, my) }); continue; }
    // Along its length, in the middle of the seat in front of the back.
    const b = backOf(p, i.room), along = long(r);
    const len = along ? r.x1 - r.x0 : r.y1 - r.y0, depth = along ? r.y1 - r.y0 : r.x1 - r.x0;
    const back = p.kind === 'bench' && p.h <= 0.6 ? 0 : Math.min(BACK, depth / 3);
    const inFront = (depth - back) / 2 + back; // from the back edge
    const angle = Math.atan2(-b.y, -b.x);
    const n = Math.max(1, Math.floor(len / PLACE));
    for (let k = 0; k < n; k++) {
      const t = (along ? r.x0 : r.y0) + ((k + 0.5) * len) / n;
      const edge = b.x > 0 ? r.x1 : b.x < 0 ? r.x0 : b.y > 0 ? r.y1 : r.y0;
      const d = edge - (b.x + b.y) * inFront;
      out.push(along ? { x: t, y: d, angle } : { x: d, y: t, angle });
    }
  }
  cache.set(i, out);
  return out;
}
