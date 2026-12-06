// Blocks -> lots -> buildings, trees, obstacles and parking spots.
import { insetRect, type Rect, rectH, rectW } from '../math';
import { RESERVES, SERVICES, SQUARES, type WildSpec, ZONES, type ZoneSpec } from '../packs';
import type { Rng } from '../rng';
import { type Block, type Building, Dir, type Fixture, LAND0, LAND_X1, LAND_Y1, type Lot, type Obstacle, type ParkSpot, type Rock, SIDEWALK_W, type Tree } from './cityTypes';
import { wildFixtures } from './fixtures';
import { WORLD } from './worldSpec';
import { lotStalls } from './parkingLayout';
import { landforms } from './landforms';
import { layoutCampus } from './campus';
import { frontageLots } from './frontage';
import { parkClear, parkPlan } from './parkLayout';
import { markFacing } from './squares';
import { roadlessSides } from './countryRoads';
import { harbourBlock } from './harbourLots';
import { type Airport, airportBlock } from './airportLots';
import type { AirportSea } from './airportSite';
import type { RoadLayout } from './roadgen';
import { compoundBlock, containerStacks, houseRows, plainStalls } from './lotLayouts';
import { walledBlock, type WalledSite } from './walledSite';
import { circuitBlock, type CircuitSite } from './circuit';

export interface LotOutput {
  airports: Airport[];
  blocks: Block[];
  lots: Lot[];
  buildings: Building[];
  trees: Tree[];
  obstacles: Obstacle[];
  rocks: Rock[];
  fixtures: Fixture[];
  parking: ParkSpot[];
  ponds: Rect[];
  /** Fenced-in sites on reserved plots (world/walledSite.ts). */
  walled: WalledSite[];
  /** Racing circuits on reserved plots (world/circuit.ts). */
  circuits: CircuitSite[];
}

function touchingSides(r: Rect, area: Rect): Dir[] {
  const e = 0.05, s: Dir[] = [];
  if (r.y0 - area.y0 < e) s.push(Dir.N);
  if (area.x1 - r.x1 < e) s.push(Dir.E);
  if (area.y1 - r.y1 < e) s.push(Dir.S);
  if (r.x0 - area.x0 < e) s.push(Dir.W);
  return s;
}

export class LotBuilder {
  readonly out: LotOutput = { airports: [], blocks: [], lots: [], buildings: [], trees: [], obstacles: [], rocks: [], fixtures: [], parking: [], ponds: [], walled: [], circuits: [] };

  private deferred: (() => void)[] = [];
  /** Runs `fn` once the whole town's laid out (runLater, from world/city.ts): lots added then come
   *  after every other, camps' too. */
  later(fn: () => void): void { this.deferred.push(fn); }
  /** What waited for the whole town (a walled site's other lots: world/walledSite.ts). */
  runLater(): void { for (const fn of this.deferred.splice(0)) fn(); }

  /** A fixture's footprint on a lot (world/fixtures.ts): trees keep clear of it. */
  keepClear(lot: number, r: Rect): void {
    const c = this.wildClear.get(lot) ?? [];
    c.push(r);
    this.wildClear.set(lot, c);
  }

  /** `seed`: the world's, for the height map rock stands on (world/relief.ts). */
  constructor(readonly rng: Rng, private seed: number) {}

  build(L: RoadLayout): LotOutput {
    const { xs, ys, clusters } = L;
    const nx = xs.length - 1;
    const corridor = (l: { rail?: boolean }) => !!l.rail;
    clusters.forEach((c) => {
      const zi = L.cellZone[c.j0 * nx + c.i0];
      const rect: Rect = {
        x0: xs[c.i0].pos + xs[c.i0].width / 2, x1: xs[c.i1 + 1].pos - xs[c.i1 + 1].width / 2,
        y0: ys[c.j0].pos + ys[c.j0].width / 2, y1: ys[c.j1 + 1].pos - ys[c.j1 + 1].width / 2,
      };
      // An airport's runs to the sea wall on its sea sides, where there's no coast road (world/airportSite.ts).
      const sea = c.airport;
      if (sea) {
        if (sea.west) rect.x0 = LAND0; else rect.x1 = LAND_X1;
        if (sea.north) rect.y0 = LAND0; else rect.y1 = LAND_Y1;
      }
      const block: Block = { id: this.out.blocks.length, rect, zone: zi, district: L.cellDistrict[c.j0 * nx + c.i0], lots: [],
        ...(c.campus !== undefined ? { campus: c.campus } : {}), ...(c.square !== undefined ? { square: c.square } : {}),
        ...(c.reserve !== undefined ? { reserve: c.reserve } : {}) };
      // Sides backing onto a corridor (world/corridors.ts), or the sea: no street there, so no sidewalk
      // and no fronts. Farmland's sides with no road along them too (world/countryRoads.ts).
      this.backs = new Set<Dir>([
        ...(corridor(ys[c.j0]) || sea?.north ? [Dir.N] : []), ...(corridor(xs[c.i1 + 1]) || (sea && !sea.west) ? [Dir.E] : []),
        ...(corridor(ys[c.j1 + 1]) || (sea && !sea.north) ? [Dir.S] : []), ...(corridor(xs[c.i0]) || sea?.west ? [Dir.W] : []),
        ...(ZONES[zi].wild?.plots && c.reserve === undefined ? roadlessSides(L, c) : []),
      ] as Dir[]);
      this.sea = sea;
      // Sides along a back alley (world/alleys.ts): lots face it, but there's no sidewalk.
      this.alleys = new Set<Dir>([
        ...(ys[c.j0].alley ? [Dir.N] : []), ...(xs[c.i1 + 1].alley ? [Dir.E] : []),
        ...(ys[c.j1 + 1].alley ? [Dir.S] : []), ...(xs[c.i0].alley ? [Dir.W] : []),
      ] as Dir[]);
      this.arterials = new Set<Dir>([
        ...(ys[c.j0].arterial ? [Dir.N] : []), ...(xs[c.i1 + 1].arterial ? [Dir.E] : []),
        ...(ys[c.j1 + 1].arterial ? [Dir.S] : []), ...(xs[c.i0].arterial ? [Dir.W] : []),
      ] as Dir[]);
      this.out.blocks.push(block);
      this.fillBlock(block, ZONES[zi]);
    });
    this.backs = new Set();
    this.sea = undefined;
    this.alleys = new Set();
    markFacing(this.out.blocks, this.out.lots);
    return this.out;
  }

  /** The block being filled: its sides that back onto a corridor (or the sea); an airport's corner. */
  private backs = new Set<Dir>();
  private sea: AirportSea | undefined;
  /** The block being filled: its sides along a back alley. */
  private alleys = new Set<Dir>();

  /** Trees go in last so they can avoid buildings and service pads. */
  plantTrees(): void {
    for (const lot of this.out.lots) {
      if (lot.use !== 'park' && lot.use !== 'plaza' && lot.use !== 'yard' && lot.use !== 'wild') continue;
      // A town square's old trees stand where its layout puts them, on the lawns between the walks.
      if (lot.square !== undefined) { this.out.trees.push(...(parkPlan(lot)?.trees ?? [])); continue; }
      this.scatterTrees(lot, ZONES[lot.zone].trees * (lot.use === 'plaza' ? 0.5 : 1));
    }
  }

  /** Open country: one lot of ground with rock formations (solid, a few overlapping boxes: buttes
   *  and outcrops) and ponds, clear of the trails around it. Farmland's (WildSpec.plots) is cut into
   *  plots, each running back from one of its roads (an arterial's first), each with its own. */
  private wild(block: Block, z: ZoneSpec): void {
    const spec = z.wild;
    if (spec?.plots) {
      for (const r of frontageLots(block.rect, this.backs, spec.plots[0], spec.plots[1], this.rng)) {
        const sides = touchingSides(r, block.rect).filter((d) => !this.backs.has(d));
        const lot = this.addLot(block, r, 'wild', sides.find((d) => this.arterials.has(d)) ?? sides[0] ?? -1);
        this.wildGround(lot, r, spec);
      }
      return;
    }
    const lot = this.addLot(block, block.rect, 'wild', -1);
    if (spec) this.wildGround(lot, block.rect, spec);
  }

  private wildGround(lot: Lot, rect: Rect, spec: WildSpec): void {
    const clear: Rect[] = [];
    this.wildClear.set(lot.id, clear);
    const area = insetRect(rect, 10);
    const w = rectW(area), h = rectH(area);
    if (w < 20 || h < 20) return;
    const per = (w * h) / 10_000;
    const fits = (r: Rect) => r.x0 >= area.x0 && r.x1 <= area.x1 && r.y0 >= area.y0 && r.y1 <= area.y1
      && !clear.some((c) => r.x0 < c.x1 + 6 && r.x1 > c.x0 - 6 && r.y0 < c.y1 + 6 && r.y1 > c.y0 - 6);
    const nPonds = Math.floor(per * spec.ponds + this.rng.next());
    for (let k = 0; k < nPonds; k++) {
      const pw = this.rng.range(spec.pondSize[0], spec.pondSize[1]), ph = this.rng.range(spec.pondSize[0], spec.pondSize[1]);
      const x = this.rng.range(area.x0, area.x1 - pw), y = this.rng.range(area.y0, area.y1 - ph);
      const r = { x0: x, y0: y, x1: x + pw, y1: y + ph };
      if (!fits(r)) continue;
      clear.push(r);
      this.out.ponds.push(r);
    }
    // Buttes, mesas, outcrops and boulders: round rock, on the high ground (world/landforms.ts).
    landforms(this.rng, this.seed, area, spec, fits, clear, this.out.rocks);
    // Cacti, skulls, lone windmills... (world/fixtures.ts).
    wildFixtures(this.rng, lot.zone, area, fits, clear, this.out.fixtures);
  }

  /** Open-country features trees keep clear of, by lot. */
  private wildClear = new Map<number, Rect[]>();

  private fillBlock(block: Block, z: ZoneSpec): void {
    if (z.layout === 'wild' && block.reserve === undefined) { this.wild(block, z); return; }
    // A sidewalk along the streets; none against a corridor's wall or along an alley.
    const r = block.rect, w = (d: Dir) => (this.backs.has(d) || this.alleys.has(d) ? 0 : SIDEWALK_W);
    const area: Rect = { x0: r.x0 + w(Dir.W), x1: r.x1 - w(Dir.E), y0: r.y0 + w(Dir.N), y1: r.y1 - w(Dir.S) };
    if (rectW(area) < 8 || rectH(area) < 8) return;
    if (block.reserve !== undefined) {
      // A plot a service fences in (a state prison: world/walledSite.ts); or kept for a place still
      // to come (world/reserves.ts): open ground, named.
      if (walledBlock(this, block, area, block.reserve, this.out.walled)) return;
      // Or a circuit (a speedway: world/circuit.ts).
      if (circuitBlock(this, block, area, block.reserve, this.out.circuits)) return;
      const lot = this.addLot(block, area, 'reserve', -1);
      lot.reserve = block.reserve;
      lot.name = RESERVES[block.reserve].name;
      return;
    }
    if (block.campus !== undefined) { this.campus(block, area, z); return; }
    if (block.square !== undefined) {
      // A town square: one green (world/parkLayout.ts lays it out), named.
      const lot = this.addLot(block, area, 'park', -1);
      lot.square = block.square;
      lot.name = SQUARES[block.square].name;
      return;
    }
    switch (z.layout) {
      case 'park': this.addLot(block, area, 'park', -1); break;
      case 'houses': houseRows(this, block, area, z, this.backs); break;
      case 'compound': compoundBlock(this, block, area, z); break;
      case 'harbour': harbourBlock(this, block, area, z, this.backs); break;
      case 'airport': {
        const a = this.sea && airportBlock(this, block, area, z, this.sea, this.out.obstacles);
        if (a) this.out.airports.push(a);
        break;
      }
      default: {
        // Every lot runs back from a street (world/frontage.ts).
        for (const r of frontageLots(area, this.backs, z.lot.min, z.lot.max, this.rng)) this.genericLot(block, r, area, z);
      }
    }
  }

  /** A campus (world/campus.ts): one long shed facing its yard, the yard on a long side (an
   *  arterial's if one runs past), a staff parking lot across the end. */
  private campus(block: Block, area: Rect, z: ZoneSpec): void {
    const r = block.rect, along = rectW(r) >= rectH(r);
    const sides = (along ? [Dir.N, Dir.S] : [Dir.W, Dir.E]).filter((d) => !this.backs.has(d));
    const front = (sides.find((d) => this.arterials.has(d)) ?? sides[0] ?? (along ? Dir.S : Dir.E)) as Dir;
    const { shed, shedLot, parking, vans } = layoutCampus(area, front, SERVICES[block.campus!].campus?.fleet);
    const lot = this.addLot(block, shedLot, 'building', front);
    lot.campus = block.campus;
    this.addBuilding(lot, shed, this.rng.range(z.lot.height[0], z.lot.height[1]), z, 'warehouse');
    // (Not marked campus: the service takes the shed's lot, world/placegen.ts.)
    if (vans) this.addLot(block, vans, 'fleet', front);
    this.addLot(block, parking, 'parking', front);
  }

  /** The block being filled: its sides that run along an arterial. */
  private arterials = new Set<Dir>();

  addLot(block: Block, rect: Rect, use: Lot['use'], front: Dir | -1): Lot {
    const lot: Lot = { id: this.out.lots.length, rect, block: block.id, zone: block.zone, use, front,
      ...(front >= 0 && this.alleys.has(front as Dir) ? { alley: true } : {}) };
    this.out.lots.push(lot);
    block.lots.push(lot.id);
    if (use === 'parking') this.out.parking.push(...(WORLD.modern ? lotStalls(lot) : plainStalls(lot)));
    return lot;
  }

  private genericLot(block: Block, r: Rect, area: Rect, z: ZoneSpec): void {
    const sides = touchingSides(r, area).filter((d) => !this.backs.has(d));
    const front: Dir | -1 = sides.length ? this.rng.pick(sides) : -1;
    if (z.layout === 'docks' && this.rng.chance(0.5)) {
      const lot = this.addLot(block, r, 'containers', front);
      containerStacks(this, lot);
      return;
    }
    const roll = this.rng.next();
    if (roll < z.parkingChance) { this.addLot(block, r, 'parking', front); return; }
    if (roll < z.parkingChance + z.plazaChance) { this.addLot(block, r, 'plaza', front); return; }
    const s = this.rng.range(z.lot.setback[0], z.lot.setback[1]);
    const b = insetRect(r, Math.max(1, s));
    // A deep lot keeps its building at the front; the rest is its yard, court or parking lot behind.
    const deep = z.lot.max;
    if (front === Dir.N) b.y1 = Math.min(b.y1, b.y0 + deep);
    else if (front === Dir.S) b.y0 = Math.max(b.y0, b.y1 - deep);
    else if (front === Dir.W) b.x1 = Math.min(b.x1, b.x0 + deep);
    else if (front === Dir.E) b.x0 = Math.max(b.x0, b.x1 - deep);
    if (rectW(b) < 6 || rectH(b) < 6) { this.addLot(block, r, 'plaza', front); return; }
    const lot = this.addLot(block, r, 'building', front);
    const h = this.rng.range(z.lot.height[0], z.lot.height[1]);
    const kind: Building['kind'] = z.layout === 'docks' || z.warehouses ? 'warehouse' : h > 21 ? 'tower' : 'block';
    this.addBuilding(lot, b, h, z, kind);
  }

  addBuilding(lot: Lot, rect: Rect, h: number, z: ZoneSpec, kind: Building['kind']): Building {
    const b: Building = { rect, h, wall: this.rng.pick(z.wall), roof: this.rng.pick(z.roof), kind, windows: z.windows, lot: lot.id };
    lot.building = b;
    this.out.buildings.push(b);
    return b;
  }

  private scatterTrees(lot: Lot, perThousand: number): void {
    const r = insetRect(lot.rect, 1.5);
    const area = Math.max(0, rectW(r) * rectH(r));
    const count = Math.floor((area / 1000) * perThousand + this.rng.next());
    const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    for (let k = 0; k < count; k++) {
      const x = this.rng.range(r.x0, r.x1), y = this.rng.range(r.y0, r.y1);
      // Keep the park's cross paths, their benches and the plaza clear (world/parkLayout.ts).
      if (lot.use === 'park' && (Math.abs(x - cx) < 4 || Math.abs(y - cy) < 4)) continue;
      if (!parkClear(lot, x, y)) continue;
      if (this.wildClear.get(lot.id)?.some((c) => x > c.x0 - 2 && x < c.x1 + 2 && y > c.y0 - 2 && y < c.y1 + 2)) continue;
      const b = lot.building?.rect;
      if (b && x > b.x0 - 2.5 && x < b.x1 + 2.5 && y > b.y0 - 2.5 && y < b.y1 + 2.5) continue;
      if (lot.pad && Math.abs(x - lot.pad.x) < 6 && Math.abs(y - lot.pad.y) < 6) continue;
      this.out.trees.push({ x, y, r: this.rng.range(1.6, 3.2) });
    }
  }
}
