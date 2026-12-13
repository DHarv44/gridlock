// Farms (zone WildSpec.farms): every farmland plot no place took (world/lotgen.ts cuts farmland into
// plots along its roads) becomes one. Most have a farmyard by the road: the drive in, the farmhouse
// on its lawn nearest the road, the barn, silo and sheds in a row behind it on the gravel; and
// fields over the rest of the plot, strips of crops running back from the road. One plot in `bare`
// is all fields. The buildings are city buildings (world/city.ts adds them after the lots'), each
// with its own front toward the road and walk-in use, drawn by generators (render/rural/), not as
// masses. A FarmBuilding keeps the whole footprint, a farmhouse's porch and all; its Building
// stops at the house's front wall. Laid out after the places (world/city.ts), before the trees,
// which keep clear of it all. Server and clients both run this: arithmetic only, no randomness.
import { type Rect, rectH, rectW } from '../math';
import { type FarmBuildingSpec, type WildSpec, ZONES } from '../packs';
import { type Building, Dir, type Lot } from './cityTypes';
import { frameOf } from './grounds';

type FarmsSpec = NonNullable<WildSpec['farms']>;

/** A field: its crop's color, and the way its rows run (along x or y). */
export interface Field { rect: Rect; crop: string; rowsX: boolean }
/** A farm building: its model's id (FarmBuildingSpec), footprint, height and facing (rad: the way
 *  its front looks, toward the road). */
export interface FarmBuilding { id: string; rect: Rect; h: number; angle: number; building: Building }
export interface Farm { tracks?: Rect[]; village?: Rect; lot: number; fields: Field[]; yard?: Rect; lawn?: Rect; drive?: Rect; buildings: FarmBuilding[] }

/** Each strip of crop's width (m, along the road) at the least and most, the margin left round the
 *  plot (grass along the road and fence lines), the drive's middle and half width (m along the road). */
const STRIP = [28, 52], EDGE = 4, DRIVE = 9, DRIVE_HALF = 2.5;
/** The gap between farm buildings, and the room left round them in the yard. */
const GAP = 6, PAD = 5;

/** A small hash of a lot's id: picks its crops and whether it has a farmyard. */
const hash = (n: number) => { let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return (h ^ (h >>> 16)) >>> 0; };

/** Lays out a farm on each farmland plot no place took (with its buildings' Buildings); `clear`
 *  tells the lot builder where no trees grow. */
export function layoutFarms(lots: Lot[], clear: (lot: number, r: Rect) => void): Farm[] {
  const out: Farm[] = [];
  for (const lot of lots) {
    const spec = ZONES[lot.zone].wild?.farms;
    if (!spec || lot.use !== 'wild' || lot.front < 0 || lot.service !== undefined) continue;
    const farm = layoutFarm(lot, spec);
    if (!farm) continue;
    out.push(farm);
    for (const r of [...farm.fields.map((x) => x.rect), ...farm.buildings.map((b) => b.rect), farm.yard, farm.lawn, farm.drive]) if (r) clear(lot.id, r);
  }
  return out;
}

function layoutFarm(lot: Lot, spec: FarmsSpec): Farm | null {
  const front = lot.front as Dir, ns = front === Dir.N || front === Dir.S;
  const L = ns ? rectW(lot.rect) : rectH(lot.rect), D = ns ? rectH(lot.rect) : rectW(lot.rect);
  if (L < 40 || D < 40) return null;
  const f = frameOf(lot.rect, front, 0), h = hash(lot.id + 1);
  const farm: Farm = { lot: lot.id, fields: [], buildings: [] };
  // The rows run back from the road (along v): along y when the road runs along x.
  const rowsX = !ns;
  const strips = (u0: number, u1: number, v0: number, v1: number, k0: number) => {
    if (u1 - u0 < 12 || v1 - v0 < 12) return;
    const n = Math.max(1, Math.round((u1 - u0) / ((STRIP[0] + STRIP[1]) / 2))), w = (u1 - u0) / n;
    for (let k = 0; k < n; k++) {
      const crop = spec.crops[(h + k0 + k * 7) % spec.crops.length];
      farm.fields.push({ rect: f.at(u0 + k * w + 0.6, u0 + (k + 1) * w - 0.6, v0, v1), crop, rowsX });
    }
  };
  const bare = spec.bare > 0 && h % spec.bare === 0;
  if (bare || !spec.buildings.length) { strips(EDGE, L - EDGE, EDGE, D - EDGE, 0); return farm; }

  // The farmyard: the farmhouse by the road, the rest in a row behind it, wrapping to a second row.
  const [house, ...rest] = spec.buildings;
  const put = (b: FarmBuildingSpec, u: number, v: number) => {
    const rect = f.at(u, u + b.size[0], v, v + b.size[1]);
    // Its Building: the footprint short of a porch, facing the road, its own walk-in use.
    const body = b.porch ? f.at(u, u + b.size[0], v + b.porch, v + b.size[1]) : rect;
    const building: Building = { rect: body, h: b.h, wall: b.color, roof: '#5e5853', kind: b.kind, windows: 0, lot: lot.id, gen: b.gen, front, use: b.use };
    farm.buildings.push({ id: b.id, rect, h: b.h, angle: f.ang(0, -1), building });
  };
  const hu = DRIVE + DRIVE_HALF + PAD, hv = 8;
  put(house, hu, hv);
  let u = DRIVE + DRIVE_HALF + PAD, v = hv + house.size[1] + GAP + 2, rowD = 0, yardU = hu + house.size[0] + PAD;
  const maxU = Math.min(L * 0.5, 80);
  for (const b of rest) {
    if (u + b.size[0] > maxU && u > DRIVE + DRIVE_HALF + PAD) { u = DRIVE + DRIVE_HALF + PAD; v += rowD + GAP; rowD = 0; }
    if (v + b.size[1] > D * 0.6) break;
    put(b, u, v);
    u += b.size[0] + GAP;
    rowD = Math.max(rowD, b.size[1]);
    yardU = Math.max(yardU, u - GAP + PAD);
  }
  const yardV = v + rowD + PAD;
  farm.lawn = f.at(hu - 3, hu + house.size[0] + 3, 2, hv + house.size[1] + 3);
  farm.yard = f.at(DRIVE - DRIVE_HALF, yardU, hv + house.size[1] + 3, yardV);
  farm.drive = f.at(DRIVE - DRIVE_HALF, DRIVE + DRIVE_HALF, 0, hv + house.size[1] + 3);
  // Fields beside the farmyard and behind it.
  strips(yardU + EDGE, L - EDGE, EDGE, D - EDGE, 0);
  strips(EDGE, yardU, yardV + EDGE, D - EDGE, 3);
  return farm;
}
