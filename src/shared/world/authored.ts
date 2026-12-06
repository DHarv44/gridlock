// A city built from a hand-made map (WorldSpec.map, world/mapTypes.ts) instead of generated on a
// grid. It fills in the same City the rest of the engine reads, so physics, the HUD and the systems
// don't care which kind they have; what an angled road or a turned building needs is on the record
// itself (Segment.ux/uy, Building.obb), and CityMap answers its lookups from the map's polygons.
// Server and clients each build it from the same data: arithmetic and Math.sqrt only, no trig
// (parking spots' angles excepted: only the server places cars, so nothing has to agree on them).
import { DISTRICTS, SERVICES, ZONES } from '../packs';
import { WORLD } from './worldSpec';
import type { Block, Building, City, Lot, Obstacle, ParkSpot, Place, RoadNode, Segment } from './cityTypes';
import { MAP_H, MAP_W } from './cityTypes';
import { type AuthoredMap, inPoly, type MapBuilding, type Obb2, obbBounds, type Pt, unit } from './mapTypes';

/** How far out the door stands from the wall (where you stand to use the place). */
const DOOR_OUT = 1.2;

export function buildAuthoredCity(map: AuthoredMap, seed: number): City {
  const zoneIx = (id: string) => Math.max(0, ZONES.findIndex((z) => z.id === id));
  const districtIx = (name: string) => Math.max(0, DISTRICTS.findIndex((d) => d.name === name));
  const areas = map.areas.map((a) => ({ poly: a.poly, zone: zoneIx(a.zone), district: districtIx(a.district) }));
  const defaultZone = zoneIx(map.defaultArea.zone), defaultDistrict = districtIx(map.defaultArea.district);
  const areaAt = (p: Pt) => areas.find((a) => inPoly(a.poly, p.x, p.y)) ?? { zone: defaultZone, district: defaultDistrict };

  // Roads: junctions and the roads between them, each at its own angle.
  const nodeIx = new Map<string, number>();
  const nodes: RoadNode[] = map.nodes.map((n, id) => {
    nodeIx.set(n.id, id);
    return { id, i: 0, j: 0, x: n.x, y: n.y, segs: [], lights: !!n.lights, wv: 0, wh: 0 };
  });
  const segs: Segment[] = map.roads.map((r, id) => {
    let a = nodes[nodeIx.get(r.a)!], b = nodes[nodeIx.get(r.b)!];
    if (!a || !b) throw new Error(`map road ${r.a}-${r.b}: unknown node`);
    const axis = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? 'h' : 'v';
    // As on a generated map, `a` is the west (or north) end.
    if ((axis === 'h' && b.x < a.x) || (axis === 'v' && b.y < a.y)) [a, b] = [b, a];
    const u = unit(b.x - a.x, b.y - a.y);
    a.segs.push(id); b.segs.push(id);
    for (const n of [a, b]) { n.wv = Math.max(n.wv, r.width); n.wh = Math.max(n.wh, r.width); }
    return {
      id, axis, a: a.id, b: b.id, x0: a.x, y0: a.y, x1: b.x, y1: b.y, width: r.width, lanes: r.lanes,
      parking: false, bridge: !!r.bridge, trail: r.surface === 'dirt', ux: u.x, uy: u.y, surface: r.surface,
      sidewalk: r.sidewalk ?? 0, ...(r.name ? { name: r.name } : {}),
    };
  });

  // Buildings: each its own lot and block (the block a sidewalk's width round it), its door out front.
  const lots: Lot[] = [], blocks: Block[] = [], buildings: Building[] = [], services: Place[] = [];
  map.buildings.forEach((mb, bi) => {
    const obb = boxOf(mb);
    const rect = obbBounds(obb);
    const area = areaAt({ x: obb.cx, y: obb.cy });
    const lotId = lots.length, blockId = blocks.length;
    const building: Building = { rect, h: mb.h, wall: mb.wall, roof: mb.roof, kind: mb.kind, windows: mb.windows, lot: lotId, obb, ...(mb.sign ? { sign: mb.sign } : {}) };
    const f = mb.front ? unit(mb.front.x, mb.front.y) : { x: -obb.uy, y: obb.ux };
    // How far the wall stands from the center toward the front: half the depth, or half the length
    // when the front is an end of the box.
    const reach = Math.abs(f.x * obb.ux + f.y * obb.uy) > 0.7 ? obb.hl : obb.hw;
    const door = { x: obb.cx + f.x * (reach + DOOR_OUT), y: obb.cy + f.y * (reach + DOOR_OUT) };
    const lot: Lot = { id: lotId, rect, block: blockId, zone: area.zone, use: 'building', building, front: -1, door };
    if (mb.service) {
      const spec = SERVICES.findIndex((s) => s.id === mb.service!.id);
      if (spec < 0) throw new Error(`map building ${bi}: unknown service "${mb.service.id}"`);
      lot.service = spec;
      lot.name = mb.service.name;
      services.push({ id: services.length, lot: lotId, verb: SERVICES[spec].verb, spec, x: door.x, y: door.y, name: mb.service.name });
    }
    lots.push(lot);
    blocks.push({ id: blockId, rect: { x0: rect.x0 - 2, y0: rect.y0 - 2, x1: rect.x1 + 2, y1: rect.y1 + 2 }, zone: area.zone, district: area.district, lots: [lotId] });
    buildings.push(building);
  });

  const obstacles: Obstacle[] = (map.obstacles ?? []).map((o) => {
    const obb = boxOf(o);
    return { rect: obbBounds(obb), h: o.h, color: o.color, kind: o.kind, obb };
  });
  // A bridge's parapets, solid, along both sides of its deck.
  for (const s of segs) {
    if (!s.bridge) continue;
    const len = Math.sqrt((s.x1 - s.x0) ** 2 + (s.y1 - s.y0) ** 2), nx = -s.uy!, ny = s.ux!;
    for (const side of [-1, 1]) {
      const off = side * (s.width / 2 + 0.25);
      const obb: Obb2 = { cx: (s.x0 + s.x1) / 2 + nx * off, cy: (s.y0 + s.y1) / 2 + ny * off, ux: s.ux!, uy: s.uy!, hl: len / 2, hw: 0.25 };
      obstacles.push({ rect: obbBounds(obb), h: 1.05, color: '#8a8275', kind: 'wall', obb });
    }
  }
  // A landlocked map ends in a solid edge all round (drawn as rock), as a generated one does.
  if (WORLD.edge === 'cliffs') {
    const W = MAP_W, H = MAP_H, a = WORLD.margin, bx = W - a, by = H - a;
    for (const r of [{ x0: 0, y0: 0, x1: W, y1: a }, { x0: 0, y0: by, x1: W, y1: H }, { x0: 0, y0: a, x1: a, y1: by }, { x0: bx, y0: a, x1: W, y1: by }]) {
      obstacles.push({ rect: r, h: 26, color: '#6b5a44', kind: 'rock' });
    }
  }
  const parking: ParkSpot[] = (map.parking ?? []).map((p) => ({ x: p.x, y: p.y, angle: Math.atan2(p.dir.y, p.dir.x), zone: areaAt(p).zone }));
  const bridges = segs.filter((s) => s.bridge).map((s) => {
    const e = s.width / 2;
    return { x0: Math.min(s.x0, s.x1) - e, y0: Math.min(s.y0, s.y1) - e, x1: Math.max(s.x0, s.x1) + e, y1: Math.max(s.y0, s.y1) + e };
  });

  // One grid cell over the whole map: the generated city's cell tables, kept so code that reads
  // them still works; CityMap answers zone and district from the areas instead.
  const line = (pos: number) => ({ pos, width: 0, lanes: 0, parking: false, arterial: false });
  return {
    seed, xs: [line(0), line(MAP_W)], ys: [line(0), line(MAP_H)], riverRow: -1, ponds: [], edge: WORLD.edge,
    cellZone: Int16Array.of(defaultZone), cellDistrict: Int16Array.of(defaultDistrict), cellBlock: Int32Array.of(-1),
    nodes, segs, blocks, lots, buildings, obstacles, rocks: [], fixtures: [], trees: (map.trees ?? []).map((t) => ({ ...t })),
    parking, services, properties: [], studios: [], bridges, interiors: [], ways: [], tables: [],
    authored: { map, water: map.water, areas, defaultZone, defaultDistrict },
  };
}

/** A map box (building or obstacle) as an oriented box. */
function boxOf(b: Pick<MapBuilding, 'at' | 'along' | 'len' | 'depth'>): Obb2 {
  const u = unit(b.along.x, b.along.y);
  return { cx: b.at.x, cy: b.at.y, ux: u.x, uy: u.y, hl: b.len / 2, hw: b.depth / 2 };
}
