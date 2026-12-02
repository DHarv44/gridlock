// Furniture as it's built, not as solid blocks: a table is a top on a post (so the legs of whoever
// sits at it go under it), a chair a cushion on a base, a stool a seat on a post, a couch or booth
// a seat with a back (and a couch arms), a stage a deck overhanging its base. Each piece is a few
// boxes for the room's batch (render/interiors.ts); `shade` darkens the parts out of the light.
import { Color } from 'three';
import type { Rect } from '../../shared/math';
import { FLAT_PROPS, type Prop } from '../../shared/world/interiors';
import { BACK, backOf, SEAT_H } from '../../shared/world/seats';

export interface Part { r: Rect; y: number; h: number; shade: number }

const tmp = new Color();
/** A colour darkened by `s` (1 = as is). */
export const shaded = (c: string, s: number): string => (s === 1 ? c : '#' + tmp.set(c).multiplyScalar(s).getHexString());

/** How thick a table top or a stage's deck is; how far a stage's deck overhangs its base (m). */
const TOP = 0.05, DECK = 0.08, LIP = 0.18;
const DARK = 0.6;

const inset = (r: Rect, m: number): Rect => ({ x0: r.x0 + m, y0: r.y0 + m, x1: r.x1 - m, y1: r.y1 - m });
const centre = (r: Rect, s: number): Rect => { const x = (r.x0 + r.x1) / 2, y = (r.y0 + r.y1) / 2; return { x0: x - s / 2, y0: y - s / 2, x1: x + s / 2, y1: y + s / 2 }; };

/** A long seat: the seat itself, the back along the wall side, and (`arms`) an arm at each end. */
function backed(p: Prop, room: Rect, seatH: number, arms: boolean): Part[] {
  const r = p.rect, b = backOf(p, room), deep = Math.min(BACK, Math.min(r.x1 - r.x0, r.y1 - r.y0) / 3);
  const back: Rect = b.x > 0 ? { ...r, x0: r.x1 - deep } : b.x < 0 ? { ...r, x1: r.x0 + deep } : b.y > 0 ? { ...r, y0: r.y1 - deep } : { ...r, y1: r.y0 + deep };
  const seat: Rect = b.x > 0 ? { ...r, x1: r.x1 - deep } : b.x < 0 ? { ...r, x0: r.x0 + deep } : b.y > 0 ? { ...r, y1: r.y1 - deep } : { ...r, y0: r.y0 + deep };
  const out: Part[] = [{ r: seat, y: 0, h: seatH, shade: 1 }, { r: back, y: 0, h: p.h, shade: 0.85 }];
  if (arms) {
    const A = 0.16, armH = seatH + 0.18;
    if (b.y !== 0) out.push({ r: { ...seat, x1: seat.x0 + A }, y: 0, h: armH, shade: 0.85 }, { r: { ...seat, x0: seat.x1 - A }, y: 0, h: armH, shade: 0.85 });
    else out.push({ r: { ...seat, y1: seat.y0 + A }, y: 0, h: armH, shade: 0.85 }, { r: { ...seat, y0: seat.y1 - A }, y: 0, h: armH, shade: 0.85 });
  }
  return out;
}

/** The boxes a piece of furniture is drawn as (in the room's frame: rect over the floor, from `y` up `h`). */
export function furnitureParts(p: Prop, room: Rect): Part[] {
  const r = p.rect, w = Math.min(r.x1 - r.x0, r.y1 - r.y0);
  switch (p.kind) {
    case 'table': return [{ r, y: p.h - TOP, h: TOP, shade: 1 }, { r: centre(r, Math.max(0.1, w * 0.18)), y: 0, h: p.h - TOP, shade: DARK }];
    case 'seat': return [{ r, y: SEAT_H - 0.14, h: 0.14, shade: 1 }, { r: inset(r, 0.07), y: 0, h: SEAT_H - 0.14, shade: DARK }];
    case 'stool': return [{ r, y: p.h - 0.06, h: 0.06, shade: 1 }, { r: centre(r, 0.08), y: 0, h: p.h - 0.06, shade: DARK }];
    case 'couch': return backed(p, room, SEAT_H - 0.03, true);
    case 'booth': return backed(p, room, SEAT_H, false);
    case 'bench': return p.h > 0.6 ? backed(p, room, SEAT_H, true) : [{ r, y: p.h - 0.08, h: 0.08, shade: 1 }, { r: inset(r, 0.06), y: 0, h: p.h - 0.08, shade: DARK }];
    case 'stage': return [{ r, y: p.h - DECK, h: DECK, shade: 1 }, { r: inset(r, Math.min(LIP, w / 4)), y: 0, h: p.h - DECK, shade: DARK }];
    default: return [{ r, y: FLAT_PROPS.has(p.kind) ? 0.06 : 0, h: p.h, shade: 1 }];
  }
}
