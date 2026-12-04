// A horse ranch (VERBS `ranch`): grounds laid out on a park lot on the edge of town, like the zoo's
// (world/grounds.ts: the same pens, barriers and props, so graze.ts keeps its horses in, population.ts
// stocks them and render/zooView.ts draws them). White three-board fencing along the road with the
// gravel drive in through the gate; the farmhouse on its lawn beside the drive; the yard behind it
// with the big barn (stalls, tack room, hay loft), a hay shed and two round pens; the riding arena
// across a lane; and the paddocks, post-and-rail, filling the rest, one an `exhibits` entry (its
// horses), each with a gate in its front fence, a trough and a hay feeder. Horses are sold at the
// barn door and delivered in the yard. Arithmetic only: server and clients agree on it. The frame
// is the zoo's: u along the road, v in from it.
import { type Rect, rectH, rectW } from '../math';
import type { ServiceSpec } from '../packs/types';
import { Dir, type Lot, type Obstacle } from './cityTypes';
import { type BarrierKind, frameOf, type Grounds, SPEC } from './grounds';

/** What a ranch paints besides its paddocks' grass: the arena's and round pens' sand, the lawn. */
export interface RanchFloor { arena: Rect; rounds: { x: number; y: number; r: number }[]; lawn: Rect }

/** The least room it needs (m, along the road and in from it), and the most it takes. */
const MIN_L = 100, MIN_D = 68, MAX_L = 180, MAX_D = 120;
/** The drive's middle (u), the yard (front, far side, back at the most), the lane past it. */
const DRIVE = 6, YARD_V = 22, YARD_U = 54, YARD_BACK = 60, LANE = 6;
/** The riding arena (up to a 20 x 40 m school), a paddock's least width, a gate's gap. */
const ARENA_L = 42, ARENA_D = 21, PADDOCK = 22, GATE = 3.6;
/** Buildings' footprints (art/ranch_buildings.py): along u, in v; the barn's middle. */
const HOUSE = [13, 9], BARN = [26, 13], SHED = [10, 7], BARN_AT = [24, 35];
/** The round pens' middles, radius and panels (sides of the polygon). */
const ROUNDS = [[46, 30.5], [46, 49]], ROUND_R = 7, ROUND_SIDES = 12;

type Run = Exclude<BarrierKind, 'pier'>;
const along = (lot: Lot) => rectW(lot.rect) >= rectH(lot.rect);

/** A park lot big enough for a ranch. */
export function ranchFit(lot: Lot): boolean {
  const long = Math.max(rectW(lot.rect), rectH(lot.rect)), short = Math.min(rectW(lot.rect), rectH(lot.rect));
  return lot.use === 'park' && lot.square === undefined && long - 8 >= MIN_L && short - 4 >= MIN_D;
}

/** Lays a ranch out on a park lot against its long side (the south or east one): its fences and
 *  buildings go into `obstacles`. `door`: where its horses are sold (the barn's door); `pad`:
 *  where a bought one's delivered (the yard). */
export function layoutRanch(lot: Lot, spec: ServiceSpec, place: number, obstacles: Obstacle[]):
  { g: Grounds; door: { x: number; y: number }; pad: { x: number; y: number; angle: number } } {
  const R = lot.rect, ns = along(lot), front = ns ? Dir.S : Dir.E;
  const long = ns ? rectW(R) : rectH(R), short = ns ? rectH(R) : rectW(R);
  const L = Math.min(long - 8, MAX_L), D = Math.min(short - 4, MAX_D), f = frameOf(R, front, (long - L) / 2);
  const yard1 = Math.min(D - 3, YARD_BACK), e = 0.2;
  const g: Grounds = { place, lot: lot.id, kind: 'ranch', rect: f.at(0, L, 0, D), gate: f.pt(DRIVE, 1), pens: [], paths: [], barriers: [],
    props: [], signs: [], pieces: [], yard: f.at(e, YARD_U, YARD_V, yard1), ranch: { arena: f.at(0, 0, 0, 0), rounds: [], lawn: f.at(12, 31, 2.5, 19) } };
  const prop = (id: string, u: number, v: number, du: number, dv: number, s?: number) => g.props.push({ id, ...f.pt(u, v), angle: f.ang(du, dv), ...(s ? { s } : {}) });
  const seg = (u0: number, v0: number, u1: number, v1: number, kind: Run, du: number, dv: number) => {
    const h = SPEC[kind].t / 2;
    obstacles.push({ rect: f.at(Math.min(u0, u1) - h, Math.max(u0, u1) + h, Math.min(v0, v1) - h, Math.max(v0, v1) + h), h: SPEC[kind].h, color: '#6b5a45', kind: 'ranch' });
    g.barriers.push({ a: f.pt(u0, v0), b: f.pt(u1, v1), kind, face: f.ang(du, dv) });
  };
  /** A straight fence from (u0, v0) to (u1, v1), its outside toward (du, dv), open at each gap
   *  (its middle and width, measured along it), a gate swung open at each. */
  const run = (u0: number, v0: number, u1: number, v1: number, kind: Run, du: number, dv: number, gaps: [number, number][] = []) => {
    const len = Math.hypot(u1 - u0, v1 - v0), eu = (u1 - u0) / len, ev = (v1 - v0) / len;
    const cut = (a: number, b: number) => { if (b - a > 0.4) seg(u0 + eu * a, v0 + ev * a, u0 + eu * b, v0 + ev * b, kind, du, dv); };
    let t = 0;
    for (const [c, w] of [...gaps].sort((a, b) => a[0] - b[0])) {
      cut(t, c - w / 2);
      prop('farm_gate', u0 + eu * (c - w / 2), v0 + ev * (c - w / 2), eu, ev);
      t = c + w / 2;
    }
    cut(t, len);
  };
  const building = (cu: number, cv: number, [w, d]: number[], h: number) => obstacles.push({ rect: f.at(cu - w / 2, cu + w / 2, cv - d / 2, cv + d / 2), h, color: '#8a4a3a', kind: 'ranch' });

  // Round the outside: white boards along the road, open for the drive; post-and-rail elsewhere.
  run(0, e, L, e, 'board', 0, -1, [[DRIVE, 6]]);
  run(e, 0, e, D, 'post', -1, 0); run(L - e, 0, L - e, D, 'post', 1, 0); run(0, D - e, L, D - e, 'post', 0, 1);
  prop('ranch_gate', DRIVE, 0.25, 0, -1);
  g.paths.push(f.at(DRIVE - 2.5, DRIVE + 2.5, 0, YARD_V + 1), f.at(DRIVE + 2.5, 20, 5.4, 7));

  // The farmhouse on its lawn, facing the road; the barn across the yard, its door toward the house.
  prop('farmhouse', 20, 11, 0, -1); building(20, 11, HOUSE, 8);
  // The barn's walked into (world/barnLayout.ts): its model's body, loft and roof, no solid block.
  const [bu, bv] = BARN_AT, bw = BARN[0] / 2;
  for (const id of ['horse_barn', 'horse_barn_loft', 'horse_barn_roof']) prop(id, bu, bv, 0, -1);
  // (A model stood at angle a has its +X along (cos a, sin a) and its +Y along (sin a, -cos a).)
  const c = f.pt(bu, bv), ba = f.ang(0, -1);
  g.rooms = [{ layout: 'barn', model: 'horse_barn', x: c.x, y: c.y,
    out: { x: Math.round(Math.cos(ba)), y: Math.round(Math.sin(ba)) }, along: { x: Math.round(Math.sin(ba)), y: Math.round(-Math.cos(ba)) } }];
  const door = f.pt(bu, bv - BARN[1] / 2 - 1.2), pad = { ...f.pt(DRIVE + 1, YARD_V + 5), angle: f.ang(0, 1) };
  prop('hay', bu - bw - 2.6, bv + 1.5, 0, 1); prop('hay', bu - bw - 2.6, bv + 4.3, 0, 1);
  if (yard1 - YARD_V >= 34) { prop('hay_shed', bu, yard1 - SHED[1] / 2 - 1.2, 0, -1); building(bu, yard1 - SHED[1] / 2 - 1.2, SHED, 5); }
  // Two round pens across the yard from the barn, each a ring of pipe panels with a gate toward it.
  for (const [cu, cv] of ROUNDS) {
    if (cv + ROUND_R > yard1 - 1) continue;
    g.ranch!.rounds.push({ ...f.pt(cu, cv), r: ROUND_R });
    for (let k = 0; k < ROUND_SIDES; k++) {
      const a0 = (k / ROUND_SIDES) * 2 * Math.PI, a1 = ((k + 1) / ROUND_SIDES) * 2 * Math.PI, am = (a0 + a1) / 2;
      const p0 = [cu + Math.cos(a0) * ROUND_R, cv + Math.sin(a0) * ROUND_R], p1 = [cu + Math.cos(a1) * ROUND_R, cv + Math.sin(a1) * ROUND_R];
      // The panel facing the barn (u falling, the frame's angle pi) is the gate.
      if (k === ROUND_SIDES / 2 - 1) { prop('farm_gate', p0[0], p0[1], p1[0] - p0[0], p1[1] - p0[1]); continue; }
      seg(p0[0], p0[1], p1[0], p1[1], 'pipe', Math.cos(am), Math.sin(am));
    }
  }
  prop('trough', ROUNDS[1][0] - ROUND_R - 1.8, ROUNDS[1][1], 1, 0);

  // The arena across the lane: white boards, a gate on its back side, three jumps set up.
  const a0 = YARD_U + LANE + 2, a1 = Math.min(L - 3, a0 + ARENA_L), av0 = 4, av1 = av0 + ARENA_D;
  g.ranch!.arena = f.at(a0, a1, av0, av1);
  run(a0, av0, a1, av0, 'board', 0, -1); run(a0, av1, a1, av1, 'board', 0, 1, [[(a1 - a0) / 2, 4]]);
  run(a0, av0, a0, av1, 'board', -1, 0); run(a1, av0, a1, av1, 'board', 1, 0);
  for (const t of [0.25, 0.5, 0.75]) prop('show_jump', a0 + (a1 - a0) * t, (av0 + av1) / 2 + (t === 0.5 ? 4 : -3), 1, 0);
  g.paths.push(f.at(YARD_U, YARD_U + LANE, YARD_V - 4, D - 0.5));

  // Paddocks: behind the arena right of the lane (a track along their front), then behind the
  // yard; one an exhibit each (each ranch starting at its own), with a gate in its front fence.
  const ex = spec.exhibits ?? [];
  const back = D - yard1 >= 18;
  const regions: { u0: number; u1: number; v0: number; v1: number; lane: boolean }[] = [{ u0: YARD_U + LANE, u1: L - e, v0: av1 + 4, v1: D - e, lane: true }];
  if (back) regions.push({ u0: e, u1: YARD_U, v0: yard1, v1: D - e, lane: false });
  else run(e, yard1, YARD_U, yard1, 'post', 0, 1);
  let n = 0;
  for (const r of regions) {
    if (n >= ex.length) break;
    const k = Math.max(1, Math.min(ex.length - n, Math.floor((r.u1 - r.u0) / PADDOCK))), w = (r.u1 - r.u0) / k;
    run(r.u0, r.v0, r.u1, r.v0, 'post', 0, -1, Array.from({ length: k }, (_, i) => [w * (i + 0.5), GATE] as [number, number]));
    // The side on the lane: behind the arena, its near side; behind the yard, its far side.
    if (r.lane) run(r.u0, r.v0, r.u0, r.v1, 'post', -1, 0);
    else run(r.u1, r.v0, r.u1, r.v1, 'post', 1, 0);
    for (let i = 0; i < k; i++) {
      const u0 = r.u0 + w * i, u1 = u0 + w, x = ex[(place + n++) % ex.length];
      if (i > 0) run(u0, r.v0, u0, r.v1, 'post', -1, 0);
      // Where they roam: clear of the trough along the side and the feeder and shed at the back.
      const shed = r.v1 - r.v0 >= 30, i0 = 0.3, roam = f.at(u0 + 3.2, u1 - 3.2, r.v0 + 3.5, r.v1 - (shed ? 6.5 : 4.2));
      g.pens.push({ rect: f.at(u0 + i0, u1 - i0, r.v0 + i0, r.v1 - i0), ground: x.ground, animal: x.animal, count: x.count, roam, face: f.ang(0, -1) });
      prop('trough', u0 + 1.6, r.v0 + 6, 1, 0);
      prop('bale_feeder', shed ? u0 + 3 : u1 - 2.4, r.v1 - 2.6, 0, 1);
      if (shed) { prop('run_in_shed', (u0 + u1) / 2 + 2, r.v1 - 3, 0, -1); building((u0 + u1) / 2 + 2, r.v1 - 3, [8, 4.5], 3.5); }
    }
  }
  // Where the staff work (ServiceSpec.staff in order): a hand at the first round pen's gate, the
  // other forking hay into the stalls down the barn's aisle, the stable hand mucking out along it,
  // the vet at a stall; then the arena's gate and the first paddock's.
  const spot = (u: number, v: number, du: number, dv: number) => ({ ...f.pt(u, v), angle: f.ang(du, dv) });
  const { out: bx, along: by } = g.rooms[0];
  /** A spot in the barn (its model's x across, toward the front, and y along), facing (dx, dy). */
  const inBarn = (x: number, y: number, dx: number, dy: number) => ({ x: c.x + bx.x * x + by.x * y, y: c.y + bx.y * x + by.y * y,
    angle: Math.atan2(bx.y * dx + by.y * dy, bx.x * dx + by.x * dy) });
  const [ru, rv] = ROUNDS[0];
  g.work = [spot(ru - ROUND_R - 1.6, rv, 1, 0), inBarn(-1.0, 7.4, -1, 0), inBarn(1.0, -7.4, 1, 0), inBarn(1.1, 5.5, 1, 0),
    spot((a0 + a1) / 2 + 3, av1 + 1.5, 0, -1), spot(YARD_U + LANE + 4, av1 + 2.5, 0, 1)];
  return { g, door, pad };
}
