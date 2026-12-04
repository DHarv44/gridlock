// Where a zoo's visitors go (docs/ZOO.md slice 4b; game/zoo/zooVisitors.ts walks them): the viewing
// spots at each pen's front, the counters of the stands that are up, and the promenade itself. Every
// leg runs by way of the promenade (world/grounds.ts lays the pens either side of it), so nobody
// cuts across a pen: out to it, along it, and in to the spot.
import type { Rect } from '../../../shared/math';
import type { ZooSpec } from '../../../shared/packs/zooTypes';
import type { Grounds } from '../../../shared/world/grounds';
import { standOf, type ZooStands } from '../../../shared/zoo/stands';

export interface TourStop { x: number; y: number; angle: number; doing: string }

/** The promenade's paving (world/grounds.ts lays it third: the entrance path, the plaza, then it). */
const promenade = (g: Grounds): Rect => g.paths[2];

/** The point on the promenade's middle line level with (x, y). */
export function onPromenade(g: Grounds, x: number, y: number): { x: number; y: number } {
  const r = promenade(g), long = r.x1 - r.x0 >= r.y1 - r.y0;
  const clamp = (v: number, a: number, b: number) => Math.min(b - 1.5, Math.max(a + 1.5, v));
  return long ? { x: clamp(x, r.x0, r.x1), y: (r.y0 + r.y1) / 2 } : { x: (r.x0 + r.x1) / 2, y: clamp(y, r.y0, r.y1) };
}

/** A pen's viewing spot: at its front, `along` m to the side of its middle, looking in. */
export function penSpot(g: Grounds, p: number, along: number, name: string): TourStop {
  const pen = g.pens[p], r = pen.rect, fx = Math.round(Math.cos(pen.face)), fy = Math.round(Math.sin(pen.face));
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2, hd = fx ? (r.x1 - r.x0) / 2 : (r.y1 - r.y0) / 2;
  const out = hd + 1.3; // past the barrier and its plinth
  return { x: cx + fx * out - fy * along, y: cy + fy * out + fx * along, angle: pen.face + Math.PI, doing: `Looking at the ${name.toLowerCase()}s` };
}

/** A stand's counter, from the customer's side. */
export function counterSpot(spec: ZooSpec, g: Grounds, stands: ZooStands, slot: number): TourStop | undefined {
  const s = standOf(spec, stands[slot]), q = g.stalls?.[slot];
  if (!s?.sell || !q) return undefined;
  const out = s.size[1] / 2 + 0.7;
  return { x: q.x + Math.cos(q.angle) * out, y: q.y + Math.sin(q.angle) * out, angle: q.angle + Math.PI, doing: `At the ${s.name.toLowerCase()}` };
}

/** The legs from where someone is to a stop: onto the promenade, along it, in to the stop. */
export function legsTo(g: Grounds, from: { x: number; y: number }, to: { x: number; y: number }): { x: number; y: number }[] {
  const a = onPromenade(g, from.x, from.y), b = onPromenade(g, to.x, to.y);
  const legs = [a, b, to].filter((p, i, all) => Math.hypot(p.x - (i ? all[i - 1] : from).x, p.y - (i ? all[i - 1] : from).y) > 0.8);
  return legs.length ? legs : [to];
}

/** The way out: by the promenade and the entrance path to just inside the gate. */
export function legsOut(g: Grounds, from: { x: number; y: number }): { x: number; y: number }[] {
  const r = g.rect, mx = (r.x0 + r.x1) / 2, my = (r.y0 + r.y1) / 2;
  const len = Math.hypot(mx - g.gate.x, my - g.gate.y) || 1, ux = (mx - g.gate.x) / len, uy = (my - g.gate.y) / len;
  return legsTo(g, from, { x: g.gate.x + ux * 1.5, y: g.gate.y + uy * 1.5 });
}
