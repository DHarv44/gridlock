// Homeless camps (packs CAMPS) in the alley under an elevated railway: in some of the stretches of
// its corridor (world/corridors.ts) between two cross streets, more of them where the zone either
// side is rough (ZoneSpec.camps), never by a station's stair towers. A camp lies at one end of its
// stretch, by the cross street people come and go by (its `mouth`). Each is a lot of its own (use
// 'camp') with a neighboring block, but not one of that block's lots: the census gives it its people
// (server game/campCensus.ts). Its spots straggle along both sides of the alley, the middle left clear.
// Server and clients both run this: Rng and arithmetic only, no trig.
import { CAMPS, ZONES } from '../packs';
import { Rng } from '../rng';
import type { Rect } from '../math';
import type { City, Lot } from './cityTypes';
import { type CampProp, layCampProps, square } from './campProps';
import { viaductExtent } from './railgen';

export interface Camp {
  lot: number;
  rect: Rect;
  /** Where the alley meets the cross street: the way in and out. */
  mouth: { x: number; y: number };
  /** Each person's place along the sides of the alley, facing across it. */
  spots: { x: number; y: number; angle: number }[];
  /** Which kind (CAMPS index). */
  kind: number;
  /** What stands in it: shelters, gear, litter, its burn barrel (world/campProps.ts). */
  props: CampProp[];
}

/** Clear of a station's stair towers and exits (m, beyond its platform's end); in from the street. */
const STATION_CLEAR = 6, MOUTH_GAP = 2;
/** The spots' band (m out from the line's middle: clear of the viaduct's columns at 3.8, room for a
 *  shelter behind: world/campProps.ts FRONT), about how far apart along it, and how far in from the
 *  camp's ends (clear of the burn barrel at the far one). */
const ROW: [number, number] = [4.8, 5.5], PITCH = 3.2, END = 2.2;

type Zone = (x: number, y: number) => number;
type Block = (x: number, y: number) => { id: number; zone: number } | null;

/** The camps along the city's elevated railway; their lots are added to city.lots. */
export function placeCamps(city: City, zoneAt: Zone, blockAt: Block, isWater: (x: number, y: number) => boolean): Camp[] {
  const r = city.railway;
  if (!r || !r.own || !r.strip || !CAMPS.length) return [];
  const rng = new Rng(city.seed ^ 0x43414d50);
  const v = r.axis === 'v';
  const along = (q: { x: number; y: number }) => (v ? q.y : q.x);
  const at = (a: number, across: number) => (v ? { x: r.pos + across, y: a } : { x: a, y: r.pos + across });
  const half = r.width / 2;
  const { a0, a1 } = viaductExtent(r);
  const ends = city.nodes.filter((q) => (v ? q.i : q.j) === r.line).sort((p, q) => along(p) - along(q));
  const width = (q: (typeof ends)[number]) => (v ? q.wh : q.wv) / 2;
  type Site = { c0: number; c1: number; side: 1 | -1; edge: number; chance: number; block: { id: number; zone: number } };
  const sites: Site[] = [];
  for (let k = 0; k + 1 < ends.length; k++) {
    const s0 = along(ends[k]) + width(ends[k]), s1 = along(ends[k + 1]) - width(ends[k + 1]);
    // Under the viaduct, clear of the stations.
    let f0 = Math.max(s0, a0), f1 = Math.min(s1, a1);
    for (const st of r.stations) {
      const b0 = st.a - st.half - STATION_CLEAR, b1 = st.a + st.half + STATION_CLEAR;
      if (b1 <= f0 || b0 >= f1) continue;
      // Keep the side still open to a street end.
      if (b0 - f0 >= f1 - b1) f1 = Math.min(f1, b0); else f0 = Math.max(f0, b1);
    }
    const mid = (s0 + s1) / 2;
    const sides = [-14, 14].map((d) => { const p = at(mid, d); return blockAt(p.x, p.y); }).filter((b) => !!b);
    const block = sides[0];
    if (!block) continue;
    const chance = Math.max(0, ...sides.map((b) => ZONES[b!.zone]?.camps ?? 0));
    // At an end of the stretch that's still a street's.
    const side: 1 | -1 = f0 === s0 ? 1 : -1, edge = side > 0 ? s0 : s1;
    if ((side > 0 ? f0 !== s0 : f1 !== s1) || chance <= 0) continue;
    sites.push({ c0: f0, c1: f1, side, edge, chance, block });
  }
  const camps: Camp[] = [];
  const picked = sites.filter((s) => rng.chance(s.chance));
  // Somewhere in town there's always one: the likeliest stretch.
  if (!picked.length && sites.length) picked.push([...sites].sort((a, b) => b.chance - a.chance)[0]);
  for (const s of picked) {
    const kind = rng.int(0, CAMPS.length - 1), spec = CAMPS[kind];
    const room = s.c1 - s.c0 - MOUTH_GAP - 1;
    const len = Math.min(room, rng.range(spec.length[0], spec.length[1]));
    if (len < spec.length[0] * 0.6) continue;
    const n0 = s.edge + s.side * MOUTH_GAP, n1 = n0 + s.side * len;
    const lo = Math.min(n0, n1), hi = Math.max(n0, n1);
    const p0 = at(lo, -half), p1 = at(hi, half);
    const rect: Rect = { x0: Math.min(p0.x, p1.x), y0: Math.min(p0.y, p1.y), x1: Math.max(p0.x, p1.x), y1: Math.max(p0.y, p1.y) };
    if ([lo, (lo + hi) / 2, hi].some((a) => { const p = at(a, 0); return isWater(p.x, p.y); })) continue;
    const lot: Lot = { id: city.lots.length, rect, block: s.block.id, zone: zoneAt((rect.x0 + rect.x1) / 2, (rect.y0 + rect.y1) / 2), use: 'camp', front: -1, name: spec.name };
    if (lot.zone < 0) lot.zone = s.block.zone;
    city.lots.push(lot);
    // Spots up each side of the alley, each side its own way: unevenly apart (some huddled close,
    // now and then a gap), a little nearer the middle or the wall, facing across it but askew.
    const lay = new Rng((city.seed ^ 0x53504f54 ^ Math.imul(lot.id + 1, 0x85ebca6b)) >>> 0);
    const spots: Camp['spots'] = [];
    for (const sd of [-1, 1]) {
      for (let a = lo + END + lay.range(0, PITCH * 0.6); a <= hi - END; a += lay.chance(0.2) ? lay.range(PITCH * 1.4, PITCH * 2.2) : lay.range(PITCH * 0.7, PITCH * 1.15)) {
        const p = at(a, sd * lay.range(ROW[0], ROW[1]));
        spots.push({ x: p.x, y: p.y, angle: square(v, sd) + lay.range(-0.5, 0.5) });
      }
    }
    const props = layCampProps(city.seed, lot.id, kind, v, r.pos, half, spots, n1, s.side);
    camps.push({ lot: lot.id, rect, mouth: at(s.edge + s.side * 0.5, 0), spots, kind, props });
  }
  return camps;
}
