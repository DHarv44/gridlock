// What stands in a homeless camp (CampSpec.props, world/camps.ts): behind each spot a shelter backs
// onto the alley's side, facing in (a tent, a tarp over a cart, cardboard, pallets, or just a
// mattress); now and then some gear between two spots (a loaded cart, bags, crates); litter in front
// of the spots; and at the camp's far end, away from the street, a burn barrel. The middle of the
// alley, between the viaduct's columns, stays clear to walk. Shared: world generation lays it out
// once for collision (collision.ts) and the renderer (render/campView.ts) draws the same things.
// Rng and arithmetic only, no trig.
import { CAMPS } from '../packs';
import type { CampPropSpec } from '../packs/types';
import { Rng } from '../rng';

export interface CampProp {
  /** Which (its camp kind's CampSpec.props index). */
  p: number;
  x: number; y: number;
  /** The way its front faces (rad, world x/y), and its footprint's half sizes on the map (m). */
  angle: number; hx: number; hy: number;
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
 *  spot it is sleeps on it (server game/campLife.ts). */
export function campBed(camp: { kind: number; props: CampProp[] }, spot: { x: number; y: number }): CampProp | null {
  const specs = CAMPS[camp.kind]?.props ?? [];
  let best: CampProp | null = null, d = Infinity;
  for (const p of camp.props) {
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

/** The alley's side (m in from its edge) things back onto; litter's line in from the spots. */
const BACK = 0.1, LITTER = 0.9;

/** One of `specs` by weight. */
function pick(rng: Rng, specs: { s: CampPropSpec; k: number }[]): number {
  let left = rng.next() * specs.reduce((t, e) => t + (e.s.weight ?? 1), 0);
  for (const e of specs) { left -= e.s.weight ?? 1; if (left < 0) return e.k; }
  return specs[specs.length - 1].k;
}

/**
 * A camp's things. `v`: the line runs north-south (its alley's sides are east and west); `pos` the
 * line's middle across, `half` the corridor's half width; `spots` as world/camps.ts laid them; `far`
 * the camp's end away from the street (along the line), `dir` the way from the street toward it.
 */
export function layCampProps(seed: number, lot: number, kind: number, v: boolean, pos: number, half: number,
  spots: { x: number; y: number; angle: number }[], far: number, dir: 1 | -1, pitch: number): CampProp[] {
  const specs = (CAMPS[kind]?.props ?? []).map((s, k) => ({ s, k }));
  if (!specs.length) return [];
  const rng = new Rng((seed ^ 0x50524f50 ^ Math.imul(lot + 1, 0x9e3779b1)) >>> 0);
  const role = (r: CampPropSpec['role']) => specs.filter((e) => e.s.role === r);
  const shelters = role('shelter'), gear = role('gear'), litter = role('litter'), fire = role('fire');
  const out: CampProp[] = [];
  const along = (q: { x: number; y: number }) => (v ? q.y : q.x), across = (q: { x: number; y: number }) => (v ? q.x : q.y) - pos;
  const at = (a: number, c: number) => (v ? { x: pos + c, y: a } : { x: a, y: pos + c });
  // Its footprint on the map: depth across the alley, width along it.
  const put = (k: number, a: number, c: number, angle: number) => {
    const s = specs[k].s, p = at(a, c);
    out.push({ p: k, x: p.x, y: p.y, angle, hx: v ? s.depth / 2 : s.width / 2, hy: v ? s.width / 2 : s.depth / 2 });
  };
  const a0 = Math.min(...spots.map(along)) - pitch / 2, a1 = Math.max(...spots.map(along)) + pitch / 2;
  for (const s of spots) {
    const a = along(s), side = Math.sign(across(s)), edge = side * (half - BACK);
    if (shelters.length) { const k = pick(rng, shelters); put(k, a, edge - side * specs[k].s.depth / 2, s.angle); }
    // Gear in the gap ahead of the spot along the line (not past the camp's end).
    for (const e of gear) {
      if (!rng.chance(e.s.chance ?? 0)) continue;
      const g = a + pitch / 2;
      if (g + e.s.width / 2 <= a1) put(e.k, g, edge - side * e.s.depth / 2, s.angle);
      break;
    }
    for (const e of litter) {
      if (!rng.chance(e.s.chance ?? 0)) continue;
      put(e.k, a + rng.range(-pitch * 0.35, pitch * 0.35), across(s) - side * LITTER, s.angle + rng.int(0, 3) * (Math.PI / 2));
      break;
    }
  }
  // The barrel: in the middle of the alley at the far end, past the last spots.
  if (fire.length) {
    const k = fire[0].k, s = specs[k].s;
    const a = Math.max(a0 + s.depth, Math.min(a1 - s.depth, far - dir * (s.depth / 2 + 0.6)));
    put(k, a, 0, 0);
  }
  return out;
}
