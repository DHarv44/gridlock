// Places built on plots kept for them before they have a service of their own (ReserveSpec.site: the
// livestock auction, the packing plant). The plot's one open lot (world/reserves.ts) keeps its use;
// on it, from its front (the side nearest the middle of the map, as walled sites: world/walledSite.ts):
//   - its buildings, city buildings with their own front (the plot's) and walk-in use, drawn by
//     generators (client render/rural/), added after every other building (world/city.ts);
//   - blocks of pens of pipe panels, two rows either side of an alley, collided as the walled
//     sites' fences are and drawn the same way, a panel at a time (render/walledView.ts), roofed
//     with the shed model's bays;
//   - pieces stood about (a loading chute, troughs, the sign), solid.
// Server and clients both run this: arithmetic only, no randomness.
import type { Rect } from '../math';
import { RESERVES } from '../packs';
import type { Building, Lot, Obstacle } from './cityTypes';
import { MAP_H, MAP_W } from './worldSpec';
import { ANGLE, type FenceRun, frame, frontToward, type SiteBuilding, type SitePiece } from './walledSite';
import type { Dir } from './cityTypes';

export interface ReserveSite {
  /** The plot's reserve (RESERVES index) and lot. */
  reserve: number;
  lot: number;
  front: Dir;
  buildings: SiteBuilding[];
  /** The pens' runs of panel, and the shed roofs' bays (pieces of the shed model). */
  fences: FenceRun[];
  pieces: SitePiece[];
}

const PEN_COLOR = '#a8aeb0';

/** Lays out every kept plot that has a site (ReserveSpec.site) and no service took: its buildings'
 *  Buildings, its pens and pieces into `obstacles`; `clear` keeps the trees off them. */
export function layoutReserveSites(lots: Lot[], obstacles: Obstacle[], clear: (lot: number, r: Rect) => void): ReserveSite[] {
  const out: ReserveSite[] = [], done = new Set<number>();
  for (const lot of lots) {
    const ri = lot.reserve, spec = ri === undefined ? undefined : RESERVES[ri].site;
    if (ri === undefined || !spec || lot.use !== 'reserve' || done.has(ri)) continue;
    done.add(ri);
    const front = frontToward(lot.rect, MAP_W / 2, MAP_H / 2), F = frame(lot.rect, front), mu = F.L / 2;
    const site: ReserveSite = { reserve: ri, lot: lot.id, front, buildings: [], fences: [], pieces: [] };
    const solid = (r: Rect, h: number, color: string, kind: Obstacle['kind']) => { obstacles.push({ rect: r, h, color, kind }); clear(lot.id, r); };
    for (const b of spec.buildings) {
      const u = mu + b.at[0], v = b.at[1];
      const rect = F.rect(u - b.size[0] / 2, u + b.size[0] / 2, v, v + b.size[1]);
      const building: Building = { rect, h: b.h, wall: b.color, roof: '#5e5853', kind: b.kind, windows: 0, lot: lot.id, gen: b.gen, front, use: b.use };
      site.buildings.push({ id: b.id, rect, h: b.h, angle: ANGLE[front], gen: b.gen, building });
      clear(lot.id, F.rect(u - b.size[0] / 2 - 3, u + b.size[0] / 2 + 3, v - 3, v + b.size[1] + 3));
    }
    const P = spec.panel;
    for (const p of spec.pens ?? []) {
      if (!P) break;
      const [w, d] = p.size, u0 = mu + p.at[0] - w / 2, u1 = u0 + w, v0 = p.at[1], v1 = v0 + d;
      const alley = 4, row = (d - alley) / 2;
      /** A run of panel from (ua, va) to (ub, vb), along u or along v, its outside `face`. */
      const run = (ua: number, va: number, ub: number, vb: number, face: Dir) => {
        const [x0, y0] = F.pt(ua, va), [x1, y1] = F.pt(ub, vb), t = 0.08;
        site.fences.push({ x0, y0, x1, y1, face });
        solid(va === vb ? F.rect(Math.min(ua, ub), Math.max(ua, ub), va - t, va + t) : F.rect(ua - t, ua + t, Math.min(va, vb), Math.max(va, vb)), P.h, PEN_COLOR, 'walled');
      };
      const n = Math.max(1, Math.round(w / p.pen)), pw = w / n;
      for (const [ra, rb] of [[v0, v0 + row], [v1 - row, v1]]) {
        // Each row's outer side and its alley side (a gap in the middle of each pen's alley side for
        // its gate), and the panels between the pens.
        const outer = ra === v0 ? ra : rb, inner = ra === v0 ? rb : ra;
        run(u0, outer, u1, outer, ra === v0 ? front : F.back);
        for (let k = 0; k < n; k++) {
          const a = u0 + k * pw, b = a + pw, g = (a + b) / 2;
          run(a, inner, g - 1.5, inner, ra === v0 ? F.back : front);
          run(g + 1.5, inner, b, inner, ra === v0 ? F.back : front);
        }
        for (let k = 0; k <= n; k++) run(u0 + k * pw, ra, u0 + k * pw, rb, k === 0 ? F.low : F.high);
      }
      // The shed's bays over the whole block, along u; the model's +X across it (toward the front).
      if (P.shed && P.bay) for (let k = 0, m = Math.max(1, Math.round(w / P.bay)); k < m; k++) {
        const [x, y] = F.pt(u0 + (k + 0.5) * (w / m), (v0 + v1) / 2);
        site.pieces.push({ model: P.shed, x, y, face: front });
      }
      clear(lot.id, F.rect(u0 - 2, u1 + 2, v0 - 2, v1 + 2));
    }
    for (const p of spec.pieces ?? []) {
      const q = p.face ?? 0, u = mu + p.at[0], v = p.at[1];
      const [sx, sy] = q % 2 ? [p.size[1], p.size[0]] : p.size;
      const [x, y] = F.pt(u, v);
      site.pieces.push({ model: p.model, x, y, face: F.turn(q) });
      solid(F.rect(u - sy / 2, u + sy / 2, v - sx / 2, v + sx / 2), p.h, '#8a8f94', 'walled');
    }
    out.push(site);
  }
  return out;
}
