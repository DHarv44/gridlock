// Tools for laying out a hand-made map (shared/world/mapTypes.ts) by place rather than by
// coordinate: a river as a ribbon along its course, a row of buildings down one side of a road, a
// city block filled with buildings. Arithmetic, Math.sqrt and Rng only (no trig), so the server
// and every client build the same map.
import type { Rng } from '../../shared/rng';
import { type MapBuilding, type MapRoad, type Pt, unit } from '../../shared/world/mapTypes';

export const add = (a: Pt, b: Pt, k = 1): Pt => ({ x: a.x + b.x * k, y: a.y + b.y * k });
export const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
export const len = (a: Pt): number => Math.sqrt(a.x * a.x + a.y * a.y);
/** A quarter turn clockwise on screen (y down): east becomes south. */
export const right = (a: Pt): Pt => ({ x: -a.y, y: a.x });

/** A band `half` either side of a course (a river): its outline, one bank then the other. */
export function ribbon(course: Pt[], half: (i: number) => number): Pt[] {
  const side = course.map((p, i) => {
    const a = course[Math.max(0, i - 1)], b = course[Math.min(course.length - 1, i + 1)];
    const n = right(unit(b.x - a.x, b.y - a.y));
    return { l: add(p, n, -half(i)), r: add(p, n, half(i)) };
  });
  return [...side.map((s) => s.l), ...side.map((s) => s.r).reverse()];
}

export interface Style { walls: string[]; roofs: string[]; kind: MapBuilding['kind']; h: [number, number]; windows: number }

/** Buildings down one side of a road (side 1: its right going from `a` to `b`), each square to
 *  the road and facing it: widths, gaps and heights by `rng`, `clear` metres kept free at each
 *  end for the junctions. `setback`: from the kerb (or the sidewalk's edge). */
export function row(rng: Rng, a: Pt, b: Pt, road: Pick<MapRoad, 'width' | 'sidewalk'>, side: 1 | -1, style: Style,
  o: { width: [number, number]; depth: [number, number]; gap: [number, number]; setback: number; clear: number; skip?: number }): MapBuilding[] {
  const d = sub(b, a), L = len(d), u = unit(d.x, d.y), n = right(u);
  const out: MapBuilding[] = [];
  let t = o.clear;
  while (true) {
    const w = rng.range(o.width[0], o.width[1]);
    if (t + w > L - o.clear) break;
    if (!rng.chance(o.skip ?? 0)) {
      const depth = rng.range(o.depth[0], o.depth[1]);
      const off = road.width / 2 + (road.sidewalk ?? 0) + o.setback + depth / 2;
      const c = add(add(a, u, t + w / 2), n, off * side);
      out.push({
        at: c, along: u, len: w, depth, h: rng.range(style.h[0], style.h[1]), kind: style.kind,
        wall: rng.pick(style.walls), roof: rng.pick(style.roofs), windows: style.windows, front: { x: -n.x * side, y: -n.y * side },
      });
    }
    t += w + rng.range(o.gap[0], o.gap[1]);
  }
  return out;
}

/** A city block between four streets of a turned grid: `c` its centre, `u` and `v` the grid's
 *  directions, `su` by `sv` its size inside the sidewalks. Two rows of buildings back to back,
 *  each facing its street across `v`, split into frontages along `u`. */
export function block(rng: Rng, c: Pt, u: Pt, v: Pt, su: number, sv: number, style: Style, frontage: [number, number]): MapBuilding[] {
  const out: MapBuilding[] = [];
  for (const side of [-1, 1]) {
    const depth = sv / 2 - rng.range(0, 3);
    let s = -su / 2;
    while (s < su / 2 - 4) {
      const w = Math.min(su / 2 - s, rng.range(frontage[0], frontage[1]));
      const at = add(add(c, u, s + w / 2), v, side * (sv / 2 - depth / 2));
      out.push({
        at, along: u, len: w - 0.4, depth, h: rng.range(style.h[0], style.h[1]), kind: style.kind,
        wall: rng.pick(style.walls), roof: rng.pick(style.roofs), windows: style.windows, front: { x: v.x * side, y: v.y * side },
      });
      s += w;
    }
  }
  return out;
}
