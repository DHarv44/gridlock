// Walled sites: a service that takes a plot kept for it (ServiceSpec.walled: a state prison) and fences
// it in. The lot builder lays the plot out (layoutWalled) from its front, the side nearest the middle of
// the map:
//   - the service's building, set back from the front, on a lot of its own (the service takes it:
//     world/placegen.ts), its door on the front;
//   - a parking lot beside it;
//   - a double fence around the rest, its front lines meeting the building's sides, with a vehicle gate
//     through both on the other side from the parking lot, a booth outside it;
//   - a tower inside each corner;
//   - out back, the yard's pieces and its buildings: a block with a generator (WalledSpec.blocks `gen`)
//     is a city building with its own front and walk-in (`halls`, added after every other building:
//     world/city.ts), one without a closed box.
// The fences, gate, towers and yard pieces collide (Obstacles of kind 'walled'); the client draws them
// from the universe's models (render/walledView.ts). Every building's footprint, height and angle is
// kept as data (`buildings`, like farms'), however it's drawn. Server and clients both run this:
// arithmetic only, no randomness.
import { type Rect, rectH, rectW } from '../math';
import { RESERVES, SERVICES } from '../packs';
import type { WalledSpec } from '../packs/types';
import { type Block, type Building, Dir, type Lot, type Obstacle } from './cityTypes';
import { MAP_H, MAP_W } from './worldSpec';

/** What of the lot builder (world/lotgen.ts) a walled site's block needs. */
interface Builder {
  addLot(block: Block, rect: Rect, use: Lot['use'], front: Dir | -1): Lot;
  /** Runs `fn` once the whole town's laid out (world/city.ts). */
  later(fn: () => void): void;
  readonly out: { obstacles: Obstacle[]; buildings: Building[] };
}

/** Fills a reserved block with the walled site of the service that takes it (into `sites`); false
 *  when none does, or the plot's too small for it (it stays open ground). */
export function walledBlock(b: Builder, block: Block, area: Rect, reserve: number, sites: WalledSite[]): boolean {
  const si = SERVICES.findIndex((s) => s.walled?.reserve === RESERVES[reserve].id);
  const spec = SERVICES[si]?.walled;
  if (!spec) return false;
  const front = frontToward(area, MAP_W / 2, MAP_H / 2);
  const out = layoutWalled(area, front, spec);
  if (!out) return false;
  // The building's lot where the plot's one lot was when it was only kept (the service takes it:
  // world/placegen.ts; nothing else does). Its other lots, their parking and what collides come once
  // the whole town's laid out, camps and all (world/city.ts runs `later`); its building goes last in
  // the city's (city.ts). So no other lot's, building's, interior's or parking spot's index moves:
  // camps and parks are laid out by lot id, and saves keep indexes.
  const lot = b.addLot(block, out.buildingLot, 'building', front);
  lot.campus = si;
  const building: Building = { rect: out.building, h: spec.building.size[2], wall: spec.building.wall, roof: spec.building.roof, kind: 'block', windows: 0, lot: lot.id };
  lot.building = building;
  b.out.buildings.push(building);
  // Its halls: city buildings on the building's lot, their fronts on the site's front, in by their use.
  const halls: Building[] = [];
  spec.blocks.forEach((s, k) => {
    const sb = out.buildings.find((x) => x.rect === out.blockRects[k]);
    if (!s.gen || !sb) return;
    sb.building = { rect: sb.rect, h: s.h, wall: s.color, roof: '#6f7275', kind: 'warehouse', windows: 0, lot: lot.id, gen: s.gen, front, use: s.use ?? 'none' };
    halls.push(sb.building);
  });
  sites.push({ service: si, lot: lot.id, front, fences: out.fences, pieces: out.pieces, buildings: out.buildings, halls });
  b.later(() => {
    for (const r of out.open) {
      const o = b.addLot(block, r, 'reserve', -1);
      o.reserve = reserve;
      o.name = SERVICES[si].name;
    }
    if (out.parking) b.addLot(block, out.parking, 'parking', front);
    b.out.obstacles.push(...out.obstacles);
  });
  return true;
}

/** A model stood on a walled site: where, and which way its +X faces (a Dir). */
export interface SitePiece { model: string; x: number; y: number; face: Dir }

/** A building on a walled site, as farms keep theirs (world/farms.ts FarmBuilding): its footprint,
 *  height and the world angle its front faces. `gen`: the generator that draws it (client
 *  render/rural/), else its model; `building`: its city building, if it's one (a hall you walk
 *  into). */
export interface SiteBuilding { id: string; rect: Rect; h: number; angle: number; gen?: string; building?: Building }

/** The world angle each Dir (N, E, S, W) faces. */
export const ANGLE = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];

/** A run of fence, end to end, its outside facing `face`. */
export interface FenceRun { x0: number; y0: number; x1: number; y1: number; face: Dir }

export interface WalledSite {
  /** The service (SERVICES index) and its building's lot. */
  service: number;
  lot: number;
  front: Dir;
  fences: FenceRun[];
  /** The gate's leaves (closed, in the fence lines), the booth, the towers and the yard's pieces. */
  pieces: SitePiece[];
  /** Its buildings: the service's (also in city.buildings), the booth, the towers and the blocks. */
  buildings: SiteBuilding[];
  /** The blocks that are city buildings (world/city.ts adds them after every other). */
  halls: Building[];
}

/** What laying a site out makes: the lots to add (the building's, its parking lot, and the open
 *  ground left), the building's footprint, what collides and what's drawn. */
export interface WalledLayout {
  buildingLot: Rect;
  building: Rect;
  parking: Rect | null;
  open: Rect[];
  obstacles: Obstacle[];
  fences: FenceRun[];
  pieces: SitePiece[];
  buildings: SiteBuilding[];
  /** Each of the spec's blocks' footprints, in order. */
  blockRects: Rect[];
}

const FENCE_T = 0.3, FENCE_COLOR = '#8a8f94', STEEL = '#6f7a72';
/** Around the building's lot, and between the parking lot and the fence (m). */
const MARGIN = 2;

/** The side of `area` facing the point (cx, cy): its front. */
export function frontToward(area: Rect, cx: number, cy: number): Dir {
  const dx = cx - (area.x0 + area.x1) / 2, dy = cy - (area.y0 + area.y1) / 2;
  if (Math.abs(dx) >= Math.abs(dy)) return dx < 0 ? Dir.W : Dir.E;
  return dy < 0 ? Dir.N : Dir.S;
}

/** The plot's frame: `u` along the front (from its left end, seen from outside), `v` in from it. */
export function frame(area: Rect, f: Dir) {
  const across = f === Dir.N || f === Dir.S;
  const L = across ? rectW(area) : rectH(area), D = across ? rectH(area) : rectW(area);
  const pt = (u: number, v: number): [number, number] => {
    // (Seen from outside: from the north looking south, the left is east.)
    switch (f) {
      case Dir.N: return [area.x1 - u, area.y0 + v];
      case Dir.S: return [area.x0 + u, area.y1 - v];
      case Dir.W: return [area.x0 + v, area.y0 + u];
      default: return [area.x1 - v, area.y1 - u];
    }
  };
  const rect = (u0: number, u1: number, v0: number, v1: number): Rect => {
    const [ax, ay] = pt(u0, v0), [bx, by] = pt(u1, v1);
    return { x0: Math.min(ax, bx), y0: Math.min(ay, by), x1: Math.max(ax, bx), y1: Math.max(ay, by) };
  };
  /** `q` quarter turns around from `f` (clockwise on the map: 1 is toward low `u`, 3 toward high). */
  const turn = (q: number): Dir => ((f + q) % 4) as Dir;
  // The ways out of each side: the back, the low-u and high-u ends.
  return { L, D, pt, rect, back: turn(2), low: turn(1), high: turn(3), turn, across };
}

/** Lays `spec` out on `area` from its `front`; null when the plot's too small for it. */
export function layoutWalled(area: Rect, front: Dir, spec: WalledSpec): WalledLayout | null {
  const F = frame(area, front), { L, D } = F;
  const [bw, bd] = spec.building.size, sb = spec.building.setback;
  const { inset: i, gap: g, meet } = spec.fence;
  const bu0 = (L - bw) / 2, bu1 = bu0 + bw, bv0 = sb, bv1 = sb + bd;
  const fo = bv0 + meet, fi = fo + g;
  if (L < bw + 2 * (spec.parking + 3 * MARGIN) || D < bv1 + 60 || fi > bv1 - 1 || fo < MARGIN * 3) return null;
  const obstacles: Obstacle[] = [], fences: FenceRun[] = [], pieces: SitePiece[] = [], buildings: SiteBuilding[] = [], blockRects: Rect[] = [];
  const solid = (r: Rect, h: number, color = STEEL) => obstacles.push({ rect: r, h, color, kind: 'walled' });
  const piece = (model: string, u: number, v: number, face: Dir) => { const [x, y] = F.pt(u, v); pieces.push({ model, x, y, face }); };
  /** A fence from (u0, v0) to (u1, v1), along u or along v, its outside `face`. */
  const run = (u0: number, v0: number, u1: number, v1: number, face: Dir) => {
    if (Math.abs(u1 - u0) + Math.abs(v1 - v0) < 0.5) return;
    const [x0, y0] = F.pt(u0, v0), [x1, y1] = F.pt(u1, v1);
    fences.push({ x0, y0, x1, y1, face });
    const h = FENCE_T / 2;
    solid(v0 === v1 ? F.rect(Math.min(u0, u1), Math.max(u0, u1), v0 - h, v0 + h) : F.rect(u0 - h, u0 + h, Math.min(v0, v1), Math.max(v0, v1)), spec.fence.h, FENCE_COLOR);
  };
  // The outer fence's ends and back: `span` around the building's middle (the rest of the plot open
  // country), or all of the plot.
  const mu = L / 2, [across, deep] = spec.fence.span ?? [L, D];
  const ua = Math.max(i, mu - across / 2), ub = Math.min(L - i, mu + across / 2), vb = Math.min(D - i, bv1 + deep);
  // The gate: halfway between the building and the fences' far end, through both.
  const gw = spec.gate.width, gu = (bu1 + ub) / 2;
  if (bu0 - ua < g + 2 * MARGIN || ub - bu1 < g + gw + spec.gate.boothSize[1] + 4 * MARGIN || vb - bv1 < 2 * g + spec.tower.size * 2) return null;
  // Both fences: the front in two pieces (meeting the building's sides; the gate's gap on the high
  // side), the two ends and the back.
  for (const [k, v] of [[0, fo], [g, fi]] as const) {
    run(ua + k, v, bu0, v, front);
    run(bu1, v, gu - gw / 2, v, front);
    run(gu + gw / 2, v, ub - k, v, front);
    run(ua + k, v, ua + k, vb - k, F.low);
    run(ub - k, v, ub - k, vb - k, F.high);
    run(ua + k, vb - k, ub - k, vb - k, F.back);
    // Its leaf, shut across the gap.
    piece(spec.gate.leaf, gu, v, front);
    solid(F.rect(gu - gw / 2, gu + gw / 2, v - FENCE_T / 2, v + FENCE_T / 2), spec.fence.h, FENCE_COLOR);
  }
  // The booth: outside the outer gate, beside the drive.
  const [bx, by, bz] = spec.gate.boothSize;
  const boothU = gu + gw / 2 + by / 2 + 1, boothV = fo - bx / 2 - 1.5;
  piece(spec.gate.booth, boothU, boothV, front);
  const booth = F.rect(boothU - by / 2, boothU + by / 2, boothV - bx / 2, boothV + bx / 2);
  solid(booth, bz, '#b9b2a2');
  buildings.push({ id: spec.gate.booth, rect: booth, h: bz, angle: ANGLE[front], ...(spec.gate.boothGen ? { gen: spec.gate.boothGen } : {}) });
  // A tower inside each corner of the inner fence, facing out the front or the back.
  const t = spec.tower.size, ti = g + t / 2 + 1;
  for (const [u, v, face] of [[ua + ti, fi + t / 2 + 1, front], [ub - ti, fi + t / 2 + 1, front], [ua + ti, vb - ti, F.back], [ub - ti, vb - ti, F.back]] as const) {
    piece(spec.tower.model, u, v, face);
    const r = F.rect(u - t / 2, u + t / 2, v - t / 2, v + t / 2);
    solid(r, spec.tower.h);
    buildings.push({ id: spec.tower.model, rect: r, h: spec.tower.h, angle: ANGLE[face], ...(spec.tower.gen ? { gen: spec.tower.gen } : {}) });
  }
  // Out back: the yard's pieces and the closed buildings, from the middle of the building's back.
  for (const y of spec.yard) {
    const q = y.face ?? 0, u = mu + y.at[0], v = bv1 + y.at[1];
    // Its size is along its +X (the front, turned) and across it.
    const [sx, sy] = q % 2 ? [y.size[1], y.size[0]] : y.size;
    piece(y.model, u, v, F.turn(q));
    solid(F.rect(u - sy / 2, u + sy / 2, v - sx / 2, v + sx / 2), y.h);
  }
  for (const b of spec.blocks) {
    const u = mu + b.at[0], v = bv1 + b.at[1];
    const r = F.rect(u - b.size[0] / 2, u + b.size[0] / 2, v - b.size[1] / 2, v + b.size[1] / 2);
    blockRects.push(r);
    // A hall with a generator is a building of its own (its Building is made once its lot is known:
    // walledBlock); one without stands closed.
    if (!b.gen) obstacles.push({ rect: r, h: b.h, color: b.color, kind: 'country' });
    buildings.push({ id: b.id, rect: r, h: b.h, angle: ANGLE[front], ...(b.gen ? { gen: b.gen } : {}) });
  }
  // The lots: the building's, the parking lot on the low side, and the open ground around them.
  const lot0 = bu0 - MARGIN, lot1 = bu1 + MARGIN, lotD = bv1 + MARGIN;
  const pv1 = fo - MARGIN, pu0 = lot0 - spec.parking >= 6 ? lot0 - spec.parking : lot0;
  const open: Rect[] = [];
  const keep = (u0: number, u1: number, v0: number, v1: number) => { if (u1 - u0 > 1 && v1 - v0 > 1) open.push(F.rect(u0, u1, v0, v1)); };
  keep(0, pu0, 0, pv1);
  keep(0, lot0, pv1, lotD);
  keep(lot1, L, 0, lotD);
  keep(0, L, lotD, D);
  const building = F.rect(bu0, bu1, bv0, bv1);
  buildings.unshift({ id: spec.building.id, rect: building, h: spec.building.size[2], angle: ANGLE[front] });
  return {
    buildingLot: F.rect(lot0, lot1, 0, lotD), building,
    parking: pu0 < lot0 ? F.rect(pu0, lot0, 0, pv1) : null,
    open, obstacles, fences, pieces, buildings, blockRects,
  };
}
