// Where December's decorations go (render/holidayView.ts draws them), the same on every client: a
// seeded share of the buildings put up lights, most homes in the suburbs and many along the shopping
// streets, fewer in the industrial and the poor parts of town. A house's strings run along its eaves,
// mostly up its gable ends too, and often over the porch; a block's along its front roofline and, over
// a shopfront, swagged under the first floor; a tower's over its shopfronts and often along its
// roofline. Along a shopping street strings swag across the street from the shopfronts. Many homes put
// a lit tree in the front yard, most a wreath on the door; the parks get lit trees, and each town
// square the big tree in place of its monument, lit trees at its corners. A world before electric
// light (WorldSpec.modern false) gets the wreaths only.
import { ZONES } from '../../shared/packs';
import type { ZoneSpec } from '../../shared/packs/types';
import { Rng } from '../../shared/rng';
import { type Building, type City, DIR_VEC, type Lot } from '../../shared/world/cityTypes';
import { type Mass, massesFor } from '../../shared/world/massing';
import { parkClear } from '../../shared/world/parkLayout';
import { WORLD } from '../../shared/world/worldSpec';

/** A bulb: ground point (x, y), `z` up (m), its color, and its set: 0 steady, 1 and 2 twinkling turn
 *  about. `owner`: the building it hangs on (hidden with it by the walk-in cutaway), -1 none. */
export interface Bulb { x: number; y: number; z: number; color: number; set: number; owner: number }
/** A model put up (art/holiday.py): at ground point (x, y), `z` up, its front (+X) turned `angle`
 *  (rad); `owner` as a bulb's. */
export interface Put { id: 'xmas_tree' | 'yard_tree' | 'wreath'; x: number; y: number; z: number; angle: number; owner: number }
export interface Decorations { bulbs: Bulb[]; puts: Put[] }

/** The strings' colors, most often multicolor (saturated, to read at night): the full set (red,
 *  green, blue, amber, purple, pink), the old four, red and green, then warm white, and icy white
 *  and blue. */
const SCHEMES: { p: number; colors: number[] }[] = [
  { p: 0.4, colors: [0xff2a1f, 0x1fe05a, 0x2f6bff, 0xffb31a, 0xa64dff, 0xff4fb4] },
  { p: 0.18, colors: [0xff3326, 0x29d15a, 0x3d74ff, 0xffbf26] },
  { p: 0.1, colors: [0xff2a1f, 0x1fe05a] },
  { p: 0.22, colors: [0xffc979] },
  { p: 0.1, colors: [0xd6ebff, 0x5b8dff] },
];
/** Bulbs this far apart along a string (m); a shopfront's string swags this far between hooks, and dips this much (m). */
const SPACING = 0.45, SWAG = 2.2, DIP = 0.22;
/** A house's gable (render/buildingDetail.ts house): its overhang all around and its height (m). */
const OVER = 0.5, GABLE = 2.4;
/** The first floor's height (m): a shopfront's string hangs just under it. */
const SHOP_Z = 3.0;

/** The share of buildings in a zone that put lights up. */
function share(z: ZoneSpec | undefined): number {
  if (!z) return 0;
  if (z.layout === 'houses') return 0.85;
  if (z.warehouses || z.layout === 'docks' || z.layout === 'compound' || z.layout === 'airport') return 0.08;
  if ((z.homePrice ?? 300) < 250) return 0.15;
  return z.busy ? 0.36 : 0.3;
}

export function holidayDecorations(city: City): Decorations {
  const bulbs: Bulb[] = [], puts: Put[] = [];
  const rng = new Rng(city.seed ^ 0xdec25);
  const modern = WORLD.modern;
  let owner = -1;

  /** A string from a to b (ground x, y and z up), `dip` the swag between hooks. */
  const string = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, colors: number[], twinkle: boolean, dip = 0) => {
    const len = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(1, Math.round(len / SPACING));
    const hooks = Math.max(1, Math.round(len / SWAG));
    for (let i = 0; i <= n; i++) {
      const t = i / n, s = (t * hooks) % 1;
      const sag = dip * 4 * s * (1 - s);
      bulbs.push({ x: ax + (bx - ax) * t, y: ay + (by - ay) * t, z: az + (bz - az) * t - sag, color: colors[bulbs.length % colors.length], set: twinkle ? 1 + (i % 2) : 0, owner });
    }
  };

  for (let bi = 0; bi < city.buildings.length; bi++) {
    const b = city.buildings[bi], lot = city.lots[b.lot];
    // One draw each, whatever's skipped, so a building's luck doesn't hang on another's.
    const roll = rng.next(), look = rng.next(), extra = rng.next(), wreath = rng.next();
    if (!lot || b.obb || lot.airport || lot.front < 0) continue;
    owner = bi;
    const zone = ZONES[lot.zone];
    const ms = massesFor(b, city.seed, bi), m = ms.find((q) => q.base < 0.5) ?? ms[0];
    const lit = modern && roll < share(zone);
    const house = b.kind === 'house';
    // A wreath on the door: most homes with lights, a few without; some lit shops.
    if (wreath < (lit ? (house ? 0.7 : 0.3) : house ? 0.12 : 0.03)) puts.push({ ...onDoor(m, lot, 1.75, 0.03), owner: bi });
    if (!lit) continue;
    let k = 0, acc = SCHEMES[0].p;
    while (look * 0.999 > acc && k < SCHEMES.length - 1) acc += SCHEMES[++k].p;
    const colors = SCHEMES[k].colors, twinkle = extra < 0.3;
    if (house) {
      houseLights(m, string, colors, twinkle, extra > 0.2);
      // Over the porch, along the front at the door's head; and a lit tree in the front yard, when
      // there's room for one.
      if (extra > 0.3) porchLights(m, lot, string, colors, twinkle);
      if (extra > 0.35) { const t = yardTree(m, lot); if (t) puts.push(t); }
    } else {
      frontLights(b, m, lot, ms, zone, string, colors, twinkle, extra > 0.5);
      // Along a shopping street, a string swagged across the street from the shopfronts.
      if (zone?.busy && extra < 0.45) { owner = -1; acrossStreet(city, m, lot, string, colors); }
    }
  }
  if (modern) {
    owner = -1;
    for (const lot of city.lots) {
      const r = lot.rect, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
      if (lot.square !== undefined) {
        // Open toward the south walk, the way the monument faces; lit trees at the square's corners.
        puts.push({ id: 'xmas_tree', x: cx, y: cy, z: 0, angle: Math.PI / 2, owner: -1 });
        for (const [sx, sy] of CORNERS) {
          const x = cx + sx * ((r.x1 - r.x0) / 2 - 3), y = cy + sy * ((r.y1 - r.y0) / 2 - 3);
          if (parkClear(lot, x, y)) puts.push({ id: 'yard_tree', x, y, z: 0, angle: 0, owner: -1 });
        }
      } else if (lot.use === 'park') {
        // A park's lit trees, in from its corners where there's room.
        for (const [sx, sy] of CORNERS) {
          const x = cx + sx * Math.max(0, (r.x1 - r.x0) / 2 - 4), y = cy + sy * Math.max(0, (r.y1 - r.y0) / 2 - 4);
          if (rng.next() < 0.75 && parkClear(lot, x, y)) puts.push({ id: 'yard_tree', x, y, z: 0, angle: 0, owner: -1 });
        }
      }
    }
  }
  return { bulbs, puts };
}

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
/** A string over a shopping street: this high (m), dipping this much in the middle. */
const OVER_Z = 6.2, OVER_DIP = 0.9;

/** Along the front wall at the porch's head, the length of the house's front less its corners. */
function porchLights(m: Mass, lot: Lot, string: Str, colors: number[], twinkle: boolean): void {
  const f = frontOf(m, lot), o = 0.12, z = 2.5, inset = 0.25;
  const dx = f.bx - f.ax, dy = f.by - f.ay;
  string(f.ax + dx * inset + f.ox * o, f.ay + dy * inset + f.oy * o, z, f.bx - dx * inset + f.ox * o, f.by - dy * inset + f.oy * o, z, colors, twinkle, DIP);
}

/** From mass `m`'s shopfront straight across its street to the far side's line, as far out again
 *  past the street's middle (a building on the north or west side only, so a pair isn't strung twice). */
function acrossStreet(city: City, m: Mass, lot: Lot, string: Str, colors: number[]): void {
  const f = frontOf(m, lot);
  if (f.ox > 0 || f.oy > 0) return;
  const mx = (f.ax + f.bx) / 2, my = (f.ay + f.by) / 2;
  // The street in front: the nearest middle line out that way.
  let d = Infinity;
  for (const s of city.segs) {
    if (s.axis === 'h' && f.oy !== 0 && mx >= Math.min(s.x0, s.x1) && mx <= Math.max(s.x0, s.x1)) { const t = (s.y0 - my) * f.oy; if (t > 0 && t < d) d = t; }
    if (s.axis === 'v' && f.ox !== 0 && my >= Math.min(s.y0, s.y1) && my <= Math.max(s.y0, s.y1)) { const t = (s.x0 - mx) * f.ox; if (t > 0 && t < d) d = t; }
  }
  if (!(d > 4 && d < 16)) return;
  string(mx, my, OVER_Z, mx + f.ox * 2 * d, my + f.oy * 2 * d, OVER_Z, colors, false, OVER_DIP);
}

type Str = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, colors: number[], twinkle: boolean, dip?: number) => void;

/** Along both eaves, just under the gable's edge, and (`rakes`) up its two ends to the ridge. */
function houseLights(m: Mass, string: Str, colors: number[], twinkle: boolean, rakes: boolean): void {
  const r = m.r, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  const along = r.x1 - r.x0 >= r.y1 - r.y0;
  // Half the length along the ridge and half the depth across it, out to the gable's edges.
  const hl = (along ? r.x1 - r.x0 : r.y1 - r.y0) / 2 + OVER, hd = (along ? r.y1 - r.y0 : r.x1 - r.x0) / 2 + OVER + 0.04;
  const P = (l: number, d: number): [number, number] => (along ? [cx + l, cy + d] : [cx + d, cy + l]);
  const e = m.h - 0.05;
  for (const s of [-1, 1]) {
    const [ax, ay] = P(-hl, s * hd), [bx, by] = P(hl, s * hd);
    string(ax, ay, e, bx, by, e, colors, twinkle);
  }
  if (!rakes) return;
  for (const s of [-1, 1]) {
    const [tx, ty] = P(s * (hl + 0.04), 0);
    for (const t of [-1, 1]) {
      const [bx, by] = P(s * (hl + 0.04), t * hd);
      string(bx, by, e + 0.05, tx, ty, m.h + GABLE + 0.06, colors, twinkle);
    }
  }
}

/** The front wall of mass `m` on its lot's street side: its two ends and the way out. */
function frontOf(m: Mass, lot: Lot): { ax: number; ay: number; bx: number; by: number; ox: number; oy: number } {
  const [ox, oy] = DIR_VEC[lot.front as number], r = m.r;
  const x = ox > 0 ? r.x1 : r.x0, y = oy > 0 ? r.y1 : r.y0;
  return ox !== 0 ? { ax: x, ay: r.y0, bx: x, by: r.y1, ox, oy } : { ax: r.x0, ay: y, bx: r.x1, by: y, ox, oy };
}

/** A block's front roofline and its shopfronts; a tower's shopfronts, and (`crown`) its roofline
 *  over the street; a shed's roofline. */
function frontLights(b: Building, m: Mass, lot: Lot, ms: Mass[], zone: ZoneSpec | undefined, string: Str, colors: number[], twinkle: boolean, crown: boolean): void {
  const f = frontOf(m, lot), o = 0.14;
  const ax = f.ax + f.ox * o, ay = f.ay + f.oy * o, bx = f.bx + f.ox * o, by = f.by + f.oy * o;
  // The front's top: the tallest mass standing on the front wall's line.
  const wall = (q: Mass) => { const g = frontOf(q, lot); return g.ox !== 0 ? g.ax : g.ay; };
  const top = Math.max(...ms.filter((q) => Math.abs(wall(q) - wall(m)) < 0.3).map((q) => q.base + q.h));
  if ((b.kind !== 'tower' && top <= 18) || crown) string(ax, ay, top + 0.06, bx, by, top + 0.06, colors, twinkle);
  const shop = !!b.sign || !!zone?.busy || b.kind === 'tower';
  if (shop && b.kind !== 'warehouse' && b.kind !== 'hangar' && m.h > SHOP_Z + 1) {
    const s = 0.25;
    string(ax + (bx - ax) * 0.02 + f.ox * s, ay + (by - ay) * 0.02 + f.oy * s, SHOP_Z, bx - (bx - ax) * 0.02 + f.ox * s, by - (by - ay) * 0.02 + f.oy * s, SHOP_Z, colors, twinkle, DIP);
  }
}

/** Where the street door is on mass `m`'s front (the lot's own door, else the middle), `out` m off
 *  the wall, `z` up: for a wreath. */
function onDoor(m: Mass, lot: Lot, z: number, out: number): Omit<Put, 'owner'> {
  const f = frontOf(m, lot), side = f.ox !== 0;
  const lo = side ? f.ay : f.ax, hi = side ? f.by : f.bx;
  let at = lot.door ? (side ? lot.door.y : lot.door.x) : (lo + hi) / 2;
  if (!(at > lo + 0.6 && at < hi - 0.6)) at = (lo + hi) / 2;
  const x = side ? f.ax + f.ox * out : at, y = side ? at : f.ay + f.oy * out;
  return { id: 'wreath', x, y, z, angle: Math.atan2(f.oy, f.ox) };
}

/** A lit tree out in the front yard by the house's far corner from the driveway (which runs from its
 *  near corner, world/pavement.ts yardDrive), if the yard's deep enough and the house wide enough. */
function yardTree(m: Mass, lot: Lot): Put | null {
  const f = frontOf(m, lot), side = f.ox !== 0, r = lot.rect;
  const yard = f.ox > 0 ? r.x1 - f.ax : f.ox < 0 ? f.ax - r.x0 : f.oy > 0 ? r.y1 - f.ay : f.ay - r.y0;
  const lo = side ? f.ay : f.ax, hi = side ? f.by : f.bx;
  if (yard < 3.2 || hi - lo < 8) return null;
  const at = hi - 1.4, out = Math.min(1.7, yard / 2);
  // Out in the yard: it stays when the cutaway takes the house away.
  return side ? { id: 'yard_tree', x: f.ax + f.ox * out, y: at, z: 0, angle: 0, owner: -1 } : { id: 'yard_tree', x: at, y: f.ay + f.oy * out, z: 0, angle: 0, owner: -1 };
}
