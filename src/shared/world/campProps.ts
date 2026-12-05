// What stands in a homeless camp (CampSpec.props, world/camps.ts): behind each spot a shelter backs
// toward the alley's side (a tent, a tarp over a cart, cardboard, pallets, or just a mattress), set
// down askew, some end-on, some pulled out from the wall; gear and bedding (a loaded cart, bags,
// crates, a spare mattress) piled in the gaps between shelters and spilling out between the spots;
// litter strewn about; and near the camp's far end, away from the street, a burn barrel. Nothing
// lines up. The middle of the alley, between the viaduct's columns, stays clear to walk, and so does
// the way out to each spot. Shared: world generation lays it out once for collision (collision.ts)
// and the renderer (render/campView.ts) draws the same things. Rng and arithmetic only, no trig.
import { CAMPS } from '../packs';
import type { CampPropSpec } from '../packs/types';
import { Rng } from '../rng';

export interface CampProp {
  /** Which (its camp kind's CampSpec.props index). */
  p: number;
  x: number; y: number;
  /** The way its front faces (rad, world x/y), and its footprint's half sizes on the map (m). */
  angle: number; hx: number; hy: number;
  /** A shelter: whose it is (its camp's spots index). */
  spot?: number;
}

/** What a camp's thing is to bump into (collision.ts): a barrel round, anything else its
 *  footprint; null if it isn't solid. */
export function campSolid(camp: { kind: number }, p: CampProp):
  { x: number; y: number; r: number; h: number } | { x0: number; y0: number; x1: number; y1: number; h: number } | null {
  const s = CAMPS[camp.kind]?.props?.[p.p];
  if (!s?.solid) return null;
  if (s.role === 'fire') return { x: p.x, y: p.y, r: s.width / 2, h: s.height };
  return { x0: p.x - p.hx, y0: p.y - p.hy, x1: p.x + p.hx, y1: p.y + p.hy, h: s.height };
}

/** The bed behind a spot (CampPropSpec.bed: a mattress), if the spot's shelter is one: whoever's
 *  spot it is sleeps on it (server game/campLife.ts). The spot's own shelter; else the nearest. */
export function campBed(camp: { kind: number; props: CampProp[]; spots?: readonly { x: number; y: number }[] },
  spot: { x: number; y: number }): CampProp | null {
  const specs = CAMPS[camp.kind]?.props ?? [];
  const i = camp.spots?.indexOf(spot) ?? -1;
  let best: CampProp | null = i >= 0 ? camp.props.find((p) => p.spot === i) ?? null : null, d = Infinity;
  if (!best) for (const p of camp.props) {
    if (specs[p.p]?.role !== 'shelter') continue;
    const e = (p.x - spot.x) ** 2 + (p.y - spot.y) ** 2;
    if (e < d) { d = e; best = p; }
  }
  return best && specs[best.p].bed ? best : null;
}

/** How far off the ground someone lying at (x, y) is: on a camp's bed, its height (the renderer's
 *  sleepers: render/pedPoses.ts). */
export function bedHeightAt(camps: readonly { kind: number; rect: { x0: number; y0: number; x1: number; y1: number }; props: CampProp[] }[],
  x: number, y: number): number {
  for (const c of camps) {
    if (x < c.rect.x0 - 1 || x > c.rect.x1 + 1 || y < c.rect.y0 - 1 || y > c.rect.y1 + 1) continue;
    for (const p of c.props) {
      const s = CAMPS[c.kind]?.props?.[p.p];
      if (s?.bed && Math.abs(x - p.x) <= p.hx && Math.abs(y - p.y) <= p.hy) return s.height;
    }
  }
  return 0;
}

/** The alley's side (m in from its edge) things back onto; how far out from the line's middle the
 *  spots come (world/camps.ts ROW, plus room to stand), so where shelters and gear behind them stop;
 *  the inner edge of the band clutter spills into between spots, clear of the viaduct's columns. */
const BACK = 0.05, FRONT = 5.95, SPILL = 4.4;
/** How far (rad) a shelter may sit askew of square to the alley, and gear off its quarter. */
const SKEW = 0.6, TILT = 0.45;
const QUARTER = Math.PI / 2;

type Spec = { s: CampPropSpec; k: number };

/** One of `specs` by weight. */
function pick(rng: Rng, specs: Spec[], weight: (s: CampPropSpec) => number): number {
  let left = rng.next() * specs.reduce((t, e) => t + weight(e.s), 0);
  for (const e of specs) { left -= weight(e.s); if (left < 0) return e.k; }
  return specs[specs.length - 1].k;
}

/** A footprint's half sizes across the alley (c) and along it (a): its depth across when square,
 *  turned end-on (`turn`) or not, `skew` (rad) off that. A bound with no trig: cos ≤ 1, |sin| ≤ |skew|. */
function extent(s: CampPropSpec, turn: boolean, skew: number): { c: number; a: number } {
  const d = turn ? s.width : s.depth, w = turn ? s.depth : s.width, k = Math.abs(skew);
  return { c: d / 2 + k * w / 2, a: w / 2 + k * d / 2 };
}

/**
 * A camp's things. `v`: the line runs north-south (its alley's sides are east and west); `pos` the
 * line's middle across, `half` the corridor's half width; `spots` as world/camps.ts laid them; `far`
 * the camp's end away from the street (along the line), `dir` the way from the street toward it.
 */
export function layCampProps(seed: number, lot: number, kind: number, v: boolean, pos: number, half: number,
  spots: { x: number; y: number; angle: number }[], far: number, dir: 1 | -1): CampProp[] {
  const specs = (CAMPS[kind]?.props ?? []).map((s, k) => ({ s, k }));
  if (!specs.length) return [];
  const rng = new Rng((seed ^ 0x50524f50 ^ Math.imul(lot + 1, 0x9e3779b1)) >>> 0);
  const role = (r: CampPropSpec['role']) => specs.filter((e) => e.s.role === r);
  const shelters = role('shelter'), gear = role('gear'), litter = role('litter'), fire = role('fire');
  const out: CampProp[] = [];
  const along = (q: { x: number; y: number }) => (v ? q.y : q.x), across = (q: { x: number; y: number }) => (v ? q.x : q.y) - pos;
  const at = (a: number, c: number) => (v ? { x: pos + c, y: a } : { x: a, y: pos + c });
  const put = (k: number, a: number, c: number, angle: number, e: { c: number; a: number }, spot?: number) => {
    const p = at(a, c);
    out.push({ p: k, x: p.x, y: p.y, angle, hx: v ? e.c : e.a, hy: v ? e.a : e.c, ...(spot === undefined ? {} : { spot }) });
  };
  const edge = half - BACK, room = edge - FRONT;
  const byGear = (s: CampPropSpec) => s.chance ?? 1;
  /** A piece of gear turned any which way: its spec, how it faces, its footprint. */
  const loose = (side: number) => {
    const k = pick(rng, gear, byGear), turn = rng.chance(0.5), tilt = rng.range(-TILT, TILT);
    const angle = square(v, side) + (turn ? QUARTER : 0) + (rng.chance(0.5) ? Math.PI : 0) + tilt;
    return { k, angle, e: extent(specs[k].s, turn, tilt) };
  };
  for (const side of [-1, 1]) {
    const mine = spots.map((s, i) => ({ s, i, a: along(s) })).filter((q) => Math.sign(across(q.s)) === side).sort((p, q) => p.a - q.a);
    // A shelter behind each spot: askew, now and then end-on, back to the wall or pulled out from
    // it, a little up or down the alley from the spot, never into the last one.
    const taken: [number, number][] = [];
    let end = -Infinity;
    for (const q of mine) {
      if (!shelters.length) break;
      const k = pick(rng, shelters, (s) => s.weight ?? 1), s = specs[k].s;
      const most = (d: number, w: number) => Math.min(SKEW, Math.max(0, (room - d) / w));
      let turn = rng.chance(0.3) && s.width <= room, skew = rng.range(-1, 1) * (turn ? most(s.width, s.depth) : most(s.depth, s.width));
      let e = extent(s, turn, skew), a = q.a + rng.range(-0.5, 0.5);
      if (a - e.a < end + 0.15 && end + 0.15 + e.a > q.a + 0.9) { turn = false; skew = 0; e = extent(s, false, 0); }
      a = Math.max(a, end + 0.15 + e.a);
      const c = side * (edge - e.c - Math.max(0, room - e.c * 2) * rng.next());
      put(k, a, c, square(v, side) + (turn ? (rng.chance(0.5) ? QUARTER : -QUARTER) : 0) + skew, e, q.i);
      taken.push([a - e.a, a + e.a]);
      end = a + e.a;
    }
    // Gear and bedding piled in the gaps between shelters, against the wall.
    for (let j = 0; gear.length && j + 1 < taken.length; j++) {
      let g0 = taken[j][1] + 0.1;
      const g1 = taken[j + 1][0] - 0.1;
      for (let n = 0; n < 2 && rng.chance(n ? 0.35 : 0.65); n++) {
        const { k, angle, e } = loose(side);
        if (g1 - g0 < e.a * 2) break;
        const a = g0 + e.a + rng.range(0, Math.min(0.5, g1 - g0 - e.a * 2));
        const c = side * (edge - e.c - Math.max(0, Math.min(rng.range(0, 0.5), room - e.c * 2)));
        put(k, a, c, angle, e);
        g0 = a + e.a + 0.1;
      }
    }
    // Some spilling out between the spots, clear of the way to each.
    for (let j = 0; gear.length && j + 1 < mine.length; j++) {
      if (!rng.chance(0.6)) continue;
      const { k, angle, e } = loose(side);
      const lo = mine[j].a + e.a + 0.45, hi = mine[j + 1].a - e.a - 0.45, c0 = SPILL + e.c, c1 = FRONT - e.c;
      if (hi >= lo && c1 >= c0) put(k, rng.range(lo, hi), side * rng.range(c0, c1), angle, e);
    }
    // Litter strewn about each spot, out into the alley.
    for (const q of mine) {
      for (const e of litter) {
        for (let n = 0; n < 3 && rng.chance(n ? 0.4 : Math.min(1, (e.s.chance ?? 0) + 0.25)); n++) {
          const h = (e.s.depth + e.s.width) / 2;
          put(e.k, q.a + rng.range(-1.4, 1.4), side * rng.range(1.5, FRONT - h), rng.range(-Math.PI, Math.PI), { c: h, a: h });
        }
      }
    }
  }
  // The barrel: near the middle of the alley at the far end, past the last spots (world/camps.ts END).
  if (fire.length) {
    const k = fire[0].k, s = specs[k].s;
    put(k, far - dir * (s.depth / 2 + 0.6 + rng.range(0, 0.4)), rng.range(-1.2, 1.2), rng.range(-Math.PI, Math.PI), { c: s.depth / 2, a: s.width / 2 });
  }
  return out;
}

/** Square to the alley on `side`, facing across it (east or west under a north-south line, north or
 *  south under an east-west one): as world/camps.ts faces the spots before setting them askew. */
export function square(v: boolean, side: number): number {
  return v ? (side < 0 ? 0 : Math.PI) : (side < 0 ? QUARTER : -QUARTER);
}
