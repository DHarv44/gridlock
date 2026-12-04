// A rendering works (VERBS `knacker`: the glue factory) laid out on a park lot on the edge of town by
// the industrial district (ServiceSpec.near), as grounds like a ranch's (world/grounds.ts), so its
// pasture's horses are stocked, kept in and drawn the same way. Along the road: the old brick works
// (art/glue_works.py), its two stacks behind, a chain fence with the drive in through the gate and
// the weighbridge hut beside it, where an animal's sold (its place: the hut's window; its pad: the
// drive in the gate). Behind the works, the concrete yard onto its loading bays; beside it and
// behind, the fenced pasture, one `exhibits` entry a paddock. Arithmetic only: server and clients
// agree on it. The frame is the zoo's: u along the road, v in from it.
import { type Rect, rectH, rectW } from '../math';
import type { ServiceSpec } from '../packs/types';
import { Dir, type Lot, type Obstacle } from './cityTypes';
import { type BarrierKind, frameOf, type Grounds, SPEC } from './grounds';

/** The least room it needs (m, along the road and in from it), and the most it takes. */
const MIN_L = 90, MIN_D = 56, MAX_L = 130, MAX_D = 90;
/** The drive's middle (u), the works (u along, v in), the yard's back, the pasture's start (u). */
const DRIVE = 9, WORKS = [18, 62, 3, 19], YARD_BACK = 36, PASTURE_U = 68;
/** The stacks' middles (u, v) and a paddock gate's gap. */
const STACKS = [[24, 22.5], [56, 22.5]], GATE = 4;

type Run = Exclude<BarrierKind, 'pier'>;
const along = (lot: Lot) => rectW(lot.rect) >= rectH(lot.rect);

/** A park lot big enough for the works and a pasture. */
export function knackerFit(lot: Lot): boolean {
  const long = Math.max(rectW(lot.rect), rectH(lot.rect)), short = Math.min(rectW(lot.rect), rectH(lot.rect));
  return lot.use === 'park' && lot.square === undefined && long - 8 >= MIN_L && short - 4 >= MIN_D;
}

/** Lays the works out on a park lot against its long side: its fences and buildings go into
 *  `obstacles`. `door`: the hut's window, where animals are sold; `pad`: the drive in the gate. */
export function layoutKnacker(lot: Lot, spec: ServiceSpec, place: number, obstacles: Obstacle[]):
  { g: Grounds; door: { x: number; y: number }; pad: { x: number; y: number; angle: number } } {
  const R = lot.rect, ns = along(lot), front = ns ? Dir.S : Dir.E;
  const long = ns ? rectW(R) : rectH(R), short = ns ? rectH(R) : rectW(R);
  const L = Math.min(long - 8, MAX_L), D = Math.min(short - 4, MAX_D), f = frameOf(R, front, (long - L) / 2), e = 0.2;
  const yard: Rect = f.at(e, PASTURE_U - 1, WORKS[3], Math.min(YARD_BACK, D - 3));
  const g: Grounds = { place, lot: lot.id, kind: 'works', rect: f.at(0, L, 0, D), gate: f.pt(DRIVE, 1), pens: [], paths: [], barriers: [],
    props: [], signs: [], pieces: [], yard };
  const prop = (id: string, u: number, v: number, du: number, dv: number, s?: number) => g.props.push({ id, ...f.pt(u, v), angle: f.ang(du, dv), ...(s ? { s } : {}) });
  const block = (u0: number, u1: number, v0: number, v1: number, h: number) => obstacles.push({ rect: f.at(u0, u1, v0, v1), h, color: '#7a3a2a', kind: 'works' });
  const seg = (u0: number, v0: number, u1: number, v1: number, kind: Run, du: number, dv: number) => {
    const h = SPEC[kind].t / 2;
    obstacles.push({ rect: f.at(Math.min(u0, u1) - h, Math.max(u0, u1) + h, Math.min(v0, v1) - h, Math.max(v0, v1) + h), h: SPEC[kind].h, color: '#5a5a52', kind: 'works' });
    g.barriers.push({ a: f.pt(u0, v0), b: f.pt(u1, v1), kind, face: f.ang(du, dv) });
  };
  /** A straight fence, open at each gap (its middle and width along it), a gate swung at each. */
  const run = (u0: number, v0: number, u1: number, v1: number, kind: Run, du: number, dv: number, gaps: [number, number][] = [], gate = 'farm_gate') => {
    const len = Math.hypot(u1 - u0, v1 - v0), eu = (u1 - u0) / len, ev = (v1 - v0) / len;
    const cut = (a: number, b: number) => { if (b - a > 0.4) seg(u0 + eu * a, v0 + ev * a, u0 + eu * b, v0 + ev * b, kind, du, dv); };
    let t = 0;
    for (const [c, w] of [...gaps].sort((a, b) => a[0] - b[0])) {
      cut(t, c - w / 2);
      if (gate) prop(gate, u0 + eu * (c - w / 2), v0 + ev * (c - w / 2), eu, ev);
      t = c + w / 2;
    }
    cut(t, len);
  };

  // The road side: the works' fence, open for the drive; the pasture's rails beyond it.
  run(0, e, PASTURE_U, e, 'fence', 0, -1, [[DRIVE, 7]], '');
  run(PASTURE_U, e, L, e, 'post', 0, -1);
  run(e, 0, e, D, 'fence', -1, 0); run(L - e, 0, L - e, D, 'post', 1, 0); run(0, D - e, L, D - e, 'post', 0, 1);
  // The weighbridge hut by the gate, and the drive in over the weighbridge to the yard.
  prop('gate_hut', DRIVE + 6, 4.2, 0, -1); block(DRIVE + 4.3, DRIVE + 7.7, 2.8, 5.6, 3);
  prop('weighbridge', DRIVE, 9, 0, 1);
  g.paths.push(f.at(DRIVE - 3.5, DRIVE + 3.5, 0, WORKS[3]), f.at(WORKS[0], WORKS[1], 0, WORKS[2]));
  const door = f.pt(DRIVE + 3.8, 4.2), pad = { ...f.pt(DRIVE, 6), angle: f.ang(0, 1) };

  // The works along the road, its stacks behind; drums, dumpsters and pallets about the yard.
  const [w0, w1, wv0, wv1] = WORKS;
  prop('glue_works', (w0 + w1) / 2, (wv0 + wv1) / 2, 0, -1); block(w0, w1, wv0, wv1, 11);
  for (const [su, sv] of STACKS) { prop('glue_stack', su, sv, 0, -1); block(su - 1.2, su + 1.2, sv - 1.2, sv + 1.2, 26); }
  const yv = Math.min(YARD_BACK, D - 3);
  prop('drums', w0 + 4, wv1 + 5.5, 0, 1); prop('drums', w0 + 7, wv1 + 4.2, 1, 0);
  prop('skip', w1 - 3, yv - 3, 1, 0); prop('skip', 6, yv - 3.2, 1, 0);
  prop('pallets', w1 - 9, yv - 2.5, 0, 1);
  if (yv < D - 3) run(e, yv, PASTURE_U, yv, 'post', 0, 1, [[PASTURE_U / 2, GATE]]);

  // The pasture beside the works and, past the yard, behind it: one paddock an exhibit each.
  const ex = spec.exhibits ?? [];
  const regions = [{ u0: PASTURE_U, u1: L - e, v0: e, v1: D - e }];
  if (D - 3 - yv >= 18) regions.push({ u0: e, u1: PASTURE_U, v0: yv, v1: D - e });
  run(PASTURE_U, e, PASTURE_U, yv, 'post', -1, 0, [[(yv - e) / 2 + 4, GATE]]);
  if (regions.length > 1 && ex.length > 1) run(PASTURE_U, yv, PASTURE_U, D - e, 'post', -1, 0);
  regions.slice(0, Math.max(1, ex.length)).forEach((r, k) => {
    const x = ex[k % Math.max(1, ex.length)];
    if (!x) return;
    const roam = f.at(r.u0 + 3.5, r.u1 - 3.5, r.v0 + 3.5, r.v1 - 5);
    g.pens.push({ rect: f.at(r.u0 + 0.3, r.u1 - 0.3, r.v0 + 0.3, r.v1 - 0.3), ground: x.ground, animal: x.animal, count: x.count, roam, face: f.ang(-1, 0) });
    prop('trough', r.u0 + 1.6, r.v0 + 8, 1, 0);
    prop('bale_feeder', r.u1 - 2.6, r.v1 - 2.6, 0, 1);
  });
  // Where the staff work: the hut's window, the loading bays, the stacks' boiler door.
  const spot = (u: number, v: number, du: number, dv: number) => ({ ...f.pt(u, v), angle: f.ang(du, dv) });
  g.work = [spot(DRIVE + 6, 6.2, 0, -1), spot((w0 + w1) / 2 - 6, wv1 + 2, 0, -1), spot((w0 + w1) / 2 + 6, wv1 + 2, 0, -1), spot(STACKS[1][0] - 2.5, STACKS[1][1], 1, 0)];
  return { g, door, pad };
}
