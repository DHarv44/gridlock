// Grounds: a service laid out in the open, fenced off one end of a park (VERBS site 'grounds'): a
// zoo. A see-through railing round it, the gate on the street under its name board, ticket booths
// either side of an entrance plaza, and a promenade the length of it between two rows of pens, one an
// exhibit (ServiceSpec.exhibits), each as wide as its animal needs. A pen shows to the promenade over
// a viewing barrier (a railing on a stone plinth, or glass for the dangerous ones) in front of a
// paved viewing bay with its bench and sign; its other sides are post-and-cable fences. Its dressing
// (a shelter, rocks, trees, a trough...) stands round the back and sides, outside the ground its
// animals roam. The keepers' yard and hut take the far end of the back row. Runs on server and
// clients, so arithmetic only, no randomness. The dressing and furniture: world/groundsDressing.ts.
import { type Rect, rectH, rectW } from '../math';
import type { ServiceSpec } from '../packs/types';
import { Dir, type Lot, type Obstacle } from './cityTypes';
import { dressGrounds } from './groundsDressing';
import type { ParkPiece } from './parkLayout';

/** A pen: its floor, a pool across the back if it has one, the animals it's kept stocked with, the
 *  ground they roam (inside the dressing), and the way it faces the promenade (rad). */
export interface Pen { rect: Rect; ground: string; pool?: Rect; animal: string; count: number; roam: Rect; face: number }

/** A straight run of barrier from a to b (render/zooView.ts repeats its panels along it), its public
 *  face that way (rad): the railing, a pen's fence, its viewing front (rail or glass), a brick pier. */
export type BarrierKind = 'rail' | 'fence' | 'front' | 'glass' | 'pier'
  /** A ranch's (world/ranch.ts): white three-board fencing, post-and-rail, a round pen's pipe panels. */
  | 'board' | 'post' | 'pipe';
export interface Barrier { a: { x: number; y: number }; b: { x: number; y: number }; kind: BarrierKind; face: number }
/** An art/park.py model stood somewhere (`sy` stretches it along its width: a shelter to its pen). */
export interface GroundsProp { id: string; x: number; y: number; angle: number; s?: number }

/** `place`: its City.services id; `gate`: the way in, on the street side; `paths`: paving (the
 *  entrance plaza and path, the promenade, the viewing bays); `yard`: the keepers' yard. */
export interface Grounds { place: number; lot: number; rect: Rect; gate: { x: number; y: number }; pens: Pen[]; paths: Rect[];
  /** A ranch (world/ranch.ts) or a rendering works (world/knacker.ts) rather than a zoo, and the
   *  ground a ranch paints. */
  kind?: 'ranch' | 'works' | 'junkyard' | 'depot'; ranch?: import('./ranch').RanchFloor;
  /** A city works yard's layout (world/worksGrounds.ts; render/worksView.ts draws it). */
  depot?: import('./worksYard').WorksYard;
  /** A junkyard's pieces (world/junkyard.ts): each its model's id, footprint, height and facing
   *  (rad: the way its front looks). Drawn as boxes until the models are in. */
  junk?: { id: string; rect: Rect; h: number; angle: number; gen?: string }[];
  barriers: Barrier[]; props: GroundsProp[]; signs: { x: number; y: number; angle: number; animal: string }[]; yard: Rect;
  /** Where you stand at the keepers' hut to run the place (docs/ZOO.md: the office); a zoo's. */
  office?: { x: number; y: number };
  /** Where its staff work (ServiceSpec.staff, in order, round again if there are more): a ranch
   *  hand at a round pen, the stable hand by the barn door. */
  work?: { x: number; y: number; angle: number }[];
  /** Its benches, lamps and trash cans (world/parkLayout.ts draws and seats them with the parks'). */
  pieces: ParkPiece[];
  /** A zoo's stand slots along the promenade's planted strips (world/groundsStalls.ts), each facing the walk. */
  stalls?: { x: number; y: number; angle: number }[];
  /** Its buildings you walk into (a ranch's barn): each an Interior (world/groundsRooms.ts). */
  rooms?: GroundsRoom[] }

/** A building on the grounds with a walk-in interior: its layout, the model that draws it (its
 *  roof and upper floor are separate models, `<model>_roof` and `<model>_loft`, cut away when you're
 *  in), its middle, and the unit vectors of its front (the model's +X) and its length (+Y). */
export interface GroundsRoom {
  layout: import('../packs/types').InteriorLayout; model: string; x: number; y: number;
  out: { x: number; y: number }; along: { x: number; y: number };
}

/** The most of a park it takes (m, along the street and in from it), and the least it needs. */
const MAX_L = 150, MAX_D = 92, MIN_L = 80, MIN_D = 56;
/** Each barrier's thickness and height (m): what it collides as. */
export const SPEC: Record<Exclude<BarrierKind, 'pier'>, { t: number; h: number }> = {
  rail: { t: 0.3, h: 2.4 }, fence: { t: 0.25, h: 2.1 }, front: { t: 0.45, h: 1.15 }, glass: { t: 0.45, h: 2.6 },
  board: { t: 0.25, h: 1.4 }, post: { t: 0.3, h: 1.3 }, pipe: { t: 0.15, h: 1.8 },
};
/** Inside the railing, the walk between pens, a pen's usual width, the promenade's band (paving
 *  6 m, a planted strip either side), the entrance's half width, the keepers' yard's length. */
const MARGIN = 2.5, WALK = 2, PEN_W = 26, PROM = 14, ENTRY = 11, KEEP = 18;
/** Half the gateway (between the gate's pillars) and a pillar's size (art/zoo_buildings.py). */
const GATE_HALF = 5.45, PILLAR = 1.1;

const along = (lot: Lot) => rectW(lot.rect) >= rectH(lot.rect);

/** How roomy grounds would be on a lot, for picking among those that fit: the more along the street,
 *  the more pens (layoutGrounds), then the deeper. A zoo takes the roomiest park, so it has a pen for
 *  every exhibit wherever the town's other parks fall. */
export function groundsRoom(lot: Lot): number {
  const long = Math.max(rectW(lot.rect), rectH(lot.rect)), short = Math.min(rectW(lot.rect), rectH(lot.rect));
  return Math.min(long - 8, MAX_L) * 1000 + Math.min(short - 4, MAX_D);
}

/** A park lot big enough for grounds. */
export function groundsFit(lot: Lot): boolean {
  const long = Math.max(rectW(lot.rect), rectH(lot.rect)), short = Math.min(rectW(lot.rect), rectH(lot.rect));
  return lot.use === 'park' && lot.square === undefined && long - 8 >= MIN_L && short - 4 >= MIN_D;
}

/** The grounds' own frame: u along the street side, v in from it. */
export interface Frame {
  at(u0: number, u1: number, v0: number, v1: number): Rect;
  pt(u: number, v: number): { x: number; y: number };
  /** The world angle of a way in the frame (du, dv). */
  ang(du: number, dv: number): number;
}

/** The frame on `R` with the street along its `front` side, `ou` in from its west or north end. */
export function frameOf(R: Rect, front: Dir, ou: number): Frame {
  if (front === Dir.S) return {
    at: (u0, u1, v0, v1) => ({ x0: R.x0 + ou + u0, x1: R.x0 + ou + u1, y0: R.y1 - v1, y1: R.y1 - v0 }),
    pt: (u, v) => ({ x: R.x0 + ou + u, y: R.y1 - v }),
    ang: (du, dv) => Math.atan2(-dv, du),
  };
  if (front === Dir.N) return {
    at: (u0, u1, v0, v1) => ({ x0: R.x0 + ou + u0, x1: R.x0 + ou + u1, y0: R.y0 + v0, y1: R.y0 + v1 }),
    pt: (u, v) => ({ x: R.x0 + ou + u, y: R.y0 + v }),
    ang: (du, dv) => Math.atan2(dv, du),
  };
  if (front === Dir.W) return {
    at: (u0, u1, v0, v1) => ({ x0: R.x0 + v0, x1: R.x0 + v1, y0: R.y0 + ou + u0, y1: R.y0 + ou + u1 }),
    pt: (u, v) => ({ x: R.x0 + v, y: R.y0 + ou + u }),
    ang: (du, dv) => Math.atan2(du, dv),
  };
  return {
    at: (u0, u1, v0, v1) => ({ x0: R.x1 - v1, x1: R.x1 - v0, y0: R.y0 + ou + u0, y1: R.y0 + ou + u1 }),
    pt: (u, v) => ({ x: R.x1 - v, y: R.y0 + ou + u }),
    ang: (du, dv) => Math.atan2(du, -dv),
  };
}

/** Which side of a lot grounds face the street from: a farm plot's own front (world/lotgen.ts
 *  wild plots), else a park's long side, the south or east one. */
export function groundsFront(lot: Lot): Dir {
  if (lot.use === 'wild' && lot.front >= 0) return lot.front as Dir;
  return along(lot) ? Dir.S : Dir.E;
}

/** A lot grounds of `min` (m, along the street and in from it) fit: a park lot or a farm plot,
 *  measured from the side they'd face the street from. */
export function groundsRoomy(lot: Lot, minL: number, minD: number): boolean {
  if (lot.square !== undefined || !(lot.use === 'park' || (lot.use === 'wild' && lot.front >= 0))) return false;
  const f = groundsFront(lot), ns = f === Dir.N || f === Dir.S;
  const long = ns ? rectW(lot.rect) : rectH(lot.rect), short = ns ? rectH(lot.rect) : rectW(lot.rect);
  return long - 8 >= minL && short - 4 >= minD;
}

/** Lays grounds out on a park lot, against its long side (the south or east one): their barriers go
 *  into `obstacles` (kind 'zoo': render/zooView.ts draws them). */
export function layoutGrounds(lot: Lot, spec: ServiceSpec, place: number, obstacles: Obstacle[]): Grounds {
  const R = lot.rect, ns = along(lot), front = ns ? Dir.S : Dir.E;
  const long = ns ? rectW(R) : rectH(R), short = ns ? rectH(R) : rectW(R);
  const L = Math.min(long - 8, MAX_L), D = Math.min(short - 4, MAX_D), ou = (long - L) / 2;
  const f = frameOf(R, front, ou), mid = L / 2;
  const barriers: Barrier[] = [];
  /** A barrier along u (at v) or along v (at u), its public face toward (du, dv). */
  const run = (u0: number, v0: number, u1: number, v1: number, kind: Exclude<BarrierKind, 'pier'>, du: number, dv: number) => {
    const s = SPEC[kind], h = s.t / 2;
    const rect = v0 === v1 ? f.at(Math.min(u0, u1), Math.max(u0, u1), v0 - h, v0 + h) : f.at(u0 - h, u0 + h, Math.min(v0, v1), Math.max(v0, v1));
    obstacles.push({ rect, h: s.h, color: '#2f3b2f', kind: 'zoo' });
    barriers.push({ a: f.pt(u0, v0), b: f.pt(u1, v1), kind, face: f.ang(du, dv) });
  };
  const pier = (u: number, v: number) => barriers.push({ a: f.pt(u, v), b: f.pt(u, v), kind: 'pier', face: 0 });

  // The railing round it, open between the gate's pillars; piers at the corners.
  const t = SPEC.rail.t / 2;
  run(0, t, mid - GATE_HALF - PILLAR, t, 'rail', 0, -1); run(mid + GATE_HALF + PILLAR, t, L, t, 'rail', 0, -1);
  run(0, D - t, L, D - t, 'rail', 0, 1);
  run(t, 0, t, D, 'rail', -1, 0); run(L - t, 0, L - t, D, 'rail', 1, 0);
  for (const [u, v] of [[0, 0], [L, 0], [0, D], [L, D]]) pier(Math.min(Math.max(u, 0.3), L - 0.3), Math.min(Math.max(v, 0.3), D - 0.3));
  for (const s of [-1, 1]) {
    const u0 = mid + s * GATE_HALF, u1 = mid + s * (GATE_HALF + PILLAR);
    obstacles.push({ rect: f.at(Math.min(u0, u1), Math.max(u0, u1), -0.3, 0.8), h: 5, color: '#8a4a3a', kind: 'zoo' });
  }

  // Two rows of pens, the promenade between; the front row parts for the entrance, the back row
  // leaves its far end to the keepers' yard.
  const P = Math.min(38, (D - 2 * MARGIN - PROM) / 2), pv0 = MARGIN + P, pv1 = D - MARGIN - P;
  const rows = [
    { u0: MARGIN, u1: L - MARGIN - KEEP - WALK, v0: D - MARGIN - P, v1: D - MARGIN, back: true },
    { u0: MARGIN, u1: mid - ENTRY, v0: MARGIN, v1: MARGIN + P, back: false },
    { u0: mid + ENTRY, u1: L - MARGIN, v0: MARGIN, v1: MARGIN + P, back: false },
  ];
  const ex = spec.exhibits ?? [];
  // Pens of about PEN_W; no more than there are exhibits: the row with the narrowest pens gets fewer.
  const ks = rows.map((row) => Math.max(1, Math.round((row.u1 - row.u0) / PEN_W)));
  while (ks.reduce((a, k) => a + k, 0) > Math.max(ex.length, rows.length)) {
    let ri = -1;
    for (let r = 0; r < rows.length; r++) {
      if (ks[r] > 1 && (ri < 0 || (rows[r].u1 - rows[r].u0) / ks[r] < (rows[ri].u1 - rows[ri].u0) / ks[ri])) ri = r;
    }
    if (ri < 0) break;
    ks[ri]--;
  }
  const pens: Pen[] = [], bays: Rect[] = [], penSpans: { u0: number; u1: number; v0: number; v1: number; back: boolean; e: (typeof ex)[number] }[] = [];
  for (const [ri, row] of rows.entries()) {
    if (!ex.length) break;
    const mine = Array.from({ length: ks[ri] }, (_, n) => ex[(pens.length + n) % ex.length]);
    const total = mine.reduce((a, e) => a + (e.space ?? 1), 0), room = row.u1 - row.u0 - WALK * (mine.length - 1);
    let u = row.u0;
    for (const e of mine) {
      const w = (room * (e.space ?? 1)) / total, u0 = u, u1 = u + w;
      u = u1 + WALK;
      // The public side faces the promenade: the back row's near side, the front row's far side.
      const pub = row.back ? row.v0 : row.v1, rear = row.back ? row.v1 : row.v0, dv = row.back ? -1 : 1;
      run(u0, pub, u1, pub, e.barrier === 'glass' ? 'glass' : 'front', 0, dv);
      run(u0, rear, u1, rear, 'fence', 0, -dv);
      run(u0, row.v0, u0, row.v1, 'fence', -1, 0); run(u1, row.v0, u1, row.v1, 'fence', 1, 0);
      const i = 0.3, pd = P * 0.4;
      const pool = e.pool ? f.at(u0 + 1.2, u1 - 1.2, row.back ? row.v1 - 1.2 - pd : row.v0 + 1.2, row.back ? row.v1 - 1.2 : row.v0 + 1.2 + pd) : undefined;
      // Where they roam: clear of the barrier in front, the dressing round the back and sides.
      const dressed = !e.pool && !!e.dressing?.length, side = dressed ? 3.2 : 1.5, back = dressed ? 7.5 : 1.5, fr = 2.2;
      const rv0 = row.back ? row.v0 + fr : row.v0 + back, rv1 = row.back ? row.v1 - back : row.v1 - fr;
      pens.push({ rect: f.at(u0 + i, u1 - i, row.v0 + i, row.v1 - i), ground: e.ground, animal: e.animal, count: e.count,
        roam: f.at(u0 + side, u1 - side, Math.min(rv0, rv1 - 4), Math.max(rv1, rv0 + 4)), face: f.ang(0, dv), ...(pool ? { pool } : {}) });
      // Its viewing bay: paving from the barrier out to the promenade.
      const cu = (u0 + u1) / 2;
      bays.push(row.back ? f.at(cu - 4.5, cu + 4.5, pv1 - 4, pub) : f.at(cu - 4.5, cu + 4.5, pub, pv0 + 4));
      penSpans.push({ u0, u1, v0: row.v0, v1: row.v1, back: row.back, e });
    }
  }
  // The keepers' yard: fenced off the promenade (its gate left open), the railing round the rest.
  const k0 = L - MARGIN - KEEP, yv0 = D - MARGIN - P;
  run(k0, yv0, k0 + KEEP / 2 - 2.5, yv0, 'fence', 0, -1); run(k0 + KEEP / 2 + 2.5, yv0, L - MARGIN, yv0, 'fence', 0, -1);
  run(k0, yv0, k0, D - MARGIN, 'fence', -1, 0);

  const paths = [f.at(mid - 5, mid + 5, 0, pv0 + 4), f.at(mid - ENTRY + 1, mid + ENTRY - 1, 0.6, 9), f.at(MARGIN, L - MARGIN, pv0 + 4, pv1 - 4),
    f.at(k0 + KEEP / 2 - 2.5, k0 + KEEP / 2 + 2.5, pv1 - 4, yv0), ...bays];
  const gate = f.pt(mid, 2);
  // The office: in front of the keepers' hut (world/groundsDressing.ts stands it, 4.5 m deep, facing
  // the promenade), at its window.
  const g: Grounds = { place, lot: lot.id, rect: f.at(0, L, 0, D), gate, pens, paths, barriers, props: [], signs: [], pieces: [],
    yard: f.at(k0, L - MARGIN, yv0, D - MARGIN), office: f.pt(k0 + KEEP / 2 + 2.5, D - MARGIN - 4 - 3.2) };
  dressGrounds(g, f, { L, D, mid, pv0, pv1, k0, yv0, entry: ENTRY, keep: KEEP, margin: MARGIN }, penSpans);
  return g;
}
