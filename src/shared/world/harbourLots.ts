// A harbor's blocks (ZoneSpec.layout 'harbour'): a row of lots along the side facing the water,
// each facing the quay, and a row behind facing the street at the back. The zone's premises (the fish
// market, the harbormaster, a crew bar, net lofts, a cannery...) take the lots in the pack's order,
// the quay row's along the quay and the back row's behind, across the harbor's blocks; lots left
// over are small plain premises. Each building is built to its form: a market hall or a shed fills
// its lot, a shopfront or loft stands at the sidewalk, a shack sits small behind its tables.
import { type Rect, rectH, rectW } from '../math';
import type { PremisesSpec, ZoneSpec } from '../packs/types';
import type { Rng } from '../rng';
import { type Block, type Building, Dir, LAND0, LAND_X1, LAND_Y1, type Lot } from './cityTypes';

/** What the lot builder lends the harbor's layout. */
export interface LotHost {
  rng: Rng;
  addLot(block: Block, rect: Rect, use: Lot['use'], front: Dir | -1): Lot;
  addBuilding(lot: Lot, rect: Rect, h: number, z: ZoneSpec, kind: Building['kind']): Building;
}

/** A block this close (m) to the land's edge faces the water on that side. */
const SHORE_NEAR = 40;
/** The quay row's depth (m); the back row wants this much at least, or the block is one row. */
const QUAY_ROW: [number, number] = [30, 38], BACK_MIN = 22;

/** The premises still to lay out, by zone and row: each a ZoneSpec.premises index. */
const queues = new WeakMap<LotHost, Map<ZoneSpec, Record<'quay' | 'back', number[]>>>();
function queueOf(host: LotHost, z: ZoneSpec): Record<'quay' | 'back', number[]> {
  let m = queues.get(host);
  if (!m) queues.set(host, (m = new Map()));
  let q = m.get(z);
  if (!q) {
    q = { quay: [], back: [] };
    (z.premises ?? []).forEach((p, i) => { for (let k = 0; k < p.count; k++) q![p.row].push(i); });
    m.set(z, q);
  }
  return q;
}

/** A rect `d0`..`d1` m in from the block's `front` edge, `t0`..`t1` along it. */
function inFrom(area: Rect, front: Dir, t0: number, t1: number, d0: number, d1: number): Rect {
  switch (front) {
    case Dir.N: return { x0: t0, x1: t1, y0: area.y0 + d0, y1: area.y0 + d1 };
    case Dir.S: return { x0: t0, x1: t1, y0: area.y1 - d1, y1: area.y1 - d0 };
    case Dir.W: return { x0: area.x0 + d0, x1: area.x0 + d1, y0: t0, y1: t1 };
    default: return { x0: area.x1 - d1, x1: area.x1 - d0, y0: t0, y1: t1 };
  }
}
const OPPOSITE = [Dir.S, Dir.W, Dir.N, Dir.E] as const;

export function harbourBlock(host: LotHost, block: Block, area: Rect, z: ZoneSpec, backs: Set<Dir>): void {
  const r = block.rect;
  // The side facing the water, if the block is on the shore.
  const sea: Dir | -1 = LAND_Y1 - r.y1 < SHORE_NEAR ? Dir.S : r.y0 - LAND0 < SHORE_NEAR ? Dir.N
    : LAND_X1 - r.x1 < SHORE_NEAR ? Dir.E : r.x0 - LAND0 < SHORE_NEAR ? Dir.W : -1;
  const wide = rectW(area) >= rectH(area);
  const front: Dir = sea >= 0 ? (sea as Dir) : wide ? (backs.has(Dir.S) ? Dir.N : Dir.S) : (backs.has(Dir.E) ? Dir.W : Dir.E);
  const ns = front === Dir.N || front === Dir.S;
  const depth = ns ? rectH(area) : rectW(area), a0 = ns ? area.x0 : area.y0, a1 = ns ? area.x1 : area.y1;
  const q = queueOf(host, z);
  const qd = Math.min(depth, host.rng.range(QUAY_ROW[0], QUAY_ROW[1]));
  const two = depth - qd >= BACK_MIN;
  const rowQ = sea >= 0 ? q.quay : q.back;
  row(host, block, z, area, front, a0, a1, two ? qd : depth, rowQ, sea >= 0 ? 'quay' : 'back', backs);
  if (two) {
    const back = OPPOSITE[front];
    row(host, block, z, area, back, a0, a1, depth - qd, q.back, 'back', backs);
  }
}

/** One row of lots `depth` m deep along the block's `front` edge, from `a0` to `a1`. */
function row(host: LotHost, block: Block, z: ZoneSpec, area: Rect, front: Dir, a0: number, a1: number, depth: number,
  queue: number[], kind: 'quay' | 'back', backs: Set<Dir>): void {
  const L = a1 - a0, rng = host.rng, P = z.premises ?? [];
  let t = 0;
  while (L - t >= z.lot.min) {
    let w = 0, prem: number | undefined;
    const head = queue[0];
    if (head !== undefined && L - t >= P[head].frontage[0]) {
      w = Math.min(rng.range(P[head].frontage[0], P[head].frontage[1]), L - t);
      prem = queue.shift();
    } else w = rng.range(z.lot.min, z.lot.max);
    if (L - t - w < z.lot.min) w = L - t;
    const rect = inFrom(area, front, a0 + t, a0 + t + w, 0, depth);
    t += w;
    // Behind the quay, now and then a lot is the vans' and the trucks' yard.
    if (prem === undefined && kind === 'back' && !backs.has(front) && rng.chance(0.3)) {
      host.addLot(block, rect, 'parking', front).harbour = kind;
      continue;
    }
    const lot = host.addLot(block, rect, 'building', backs.has(front) ? -1 : front);
    lot.harbour = kind;
    if (prem !== undefined) { lot.premises = prem; lot.name = P[prem].name; }
    build(host, lot, z, prem === undefined ? undefined : P[prem], area, front, a0 + t - w, a0 + t, depth);
  }
}

/** Its building, to its form, in from the lot's front. */
function build(host: LotHost, lot: Lot, z: ZoneSpec, p: PremisesSpec | undefined, area: Rect, front: Dir,
  t0: number, t1: number, depth: number): void {
  const rng = host.rng, form = p?.form;
  // [setback from the front, depth, gap each side]
  const [set0, deep, side] = form === 'hall' ? [2, depth - 4, 1.5] : form === 'shed' ? [4, depth - 3, 2]
    : form === 'office' ? [1.5, 11, 0.5] : form === 'loft' ? [0.5, 9, 0.5] : form === 'shack' ? [3.5, 6.5, 0]
    : [0.5, rng.range(14, 24), 0.4];
  // Tables or nets out front (PremisesSpec.dress): the building stands back to make room for them.
  const set = form !== 'shack' && p?.dress?.some((d) => d === 'tables' || d === 'nets') ? set0 + 3 : set0;
  let u0 = t0 + side, u1 = t1 - side;
  // A shack is narrower than its plot: tables beside it as well as out front.
  if (form === 'shack' && u1 - u0 > 9) { const m = (u0 + u1) / 2 + rng.range(-1, 1); u0 = m - 4.5; u1 = m + 4.5; }
  const d1 = Math.min(set + deep, depth - 1);
  const rect = inFrom(area, front, u0, u1, set, d1);
  if (rectW(rect) < 6 || rectH(rect) < 6) { lot.use = 'plaza'; return; }
  const h = p ? rng.range(p.h[0], p.h[1]) : rng.range(z.lot.height[0], z.lot.height[1]);
  const b = host.addBuilding(lot, rect, h, z, form === 'hall' || form === 'shed' ? 'warehouse' : 'block');
  if (p?.wall?.length) b.wall = rng.pick(p.wall);
  if (p?.roof?.length) b.roof = rng.pick(p.roof);
}
