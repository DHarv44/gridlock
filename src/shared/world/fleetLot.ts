// A delivery fleet's van lot (a campus's, ServiceSpec.campus.fleet; world/campus.ts), laid out the
// way a delivery station's is: long rows of numbered bays, the vans backed in (nose to the aisle,
// ready to roll out), each aisle with a row of bays either side, a cross-aisle along the back joining
// the aisles, one gate in off the street and one out. Arithmetic only (server and clients agree): the
// ground paint draws it, the server parks the depot's vans in its bays, and a story sends you to a
// free one.
import { DIR_VEC, type Lot } from './cityTypes';

/** A bay's width and depth, an aisle's width, the planted strip round the edge, and the apron
 *  in from the gates before the first bay (m). */
export const VAN_BAY_W = 3.2, VAN_BAY_D = 6.6, VAN_AISLE = 7.5, EDGE = 1.2, APRON = 4;

/** A bay: its middle, which way a van in it faces (out to the aisle), and its painted name ("B12"). */
export interface VanBay { x: number; y: number; angle: number; label: string }

/** `u` across the lot (left to right, facing in from the street), `v` in from its front edge. */
export interface FleetLayout {
  lot: number;
  /** Out of the lot to its street; across it (left to right, facing in). */
  fx: number; fy: number; ax: number; ay: number;
  /** The middle of its front edge; its width (across) and depth (in from the street). */
  ox: number; oy: number; width: number; depth: number;
  /** Each aisle's middle (u), and its gate: in off the street, out to it, or both. */
  aisles: { u: number; way: 'in' | 'out' | 'both' }[];
  /** Rows of bays: across (u0..u1), their letter, which way they face (+1: to higher u), the bays. */
  rows: { u0: number; u1: number; letter: string; face: 1 | -1; bays: VanBay[] }[];
  /** Where the bays run (v), and the cross-aisle along the back (v). */
  bays: { v0: number; v1: number }; back: { v0: number; v1: number };
  /** Every bay, row by row. */
  all: VanBay[];
}

const cache = new WeakMap<Lot, FleetLayout | null>();

/** The world point at (u across, v in) on a layout. */
export const fleetAt = (f: FleetLayout, u: number, v: number) => ({ x: f.ox + f.ax * u - f.fx * v, y: f.oy + f.ay * u - f.fy * v });

/** A van lot's layout; null for any other lot. */
export function fleetLayout(lot: Lot): FleetLayout | null {
  if (cache.has(lot)) return cache.get(lot)!;
  let out: FleetLayout | null = null;
  if (lot.use === 'fleet' && lot.front !== -1) {
    const [fx, fy] = DIR_VEC[lot.front], ax = fy, ay = -fx, r = lot.rect;
    const width = fx ? r.y1 - r.y0 : r.x1 - r.x0, depth = fx ? r.x1 - r.x0 : r.y1 - r.y0;
    const ox = (r.x0 + r.x1) / 2 + fx * depth / 2, oy = (r.y0 + r.y1) / 2 + fy * depth / 2;
    // As many aisles (a row either side of each) as fit across; the bays from the apron in to the
    // cross-aisle at the back.
    const unit = 2 * VAN_BAY_D + VAN_AISLE, n = Math.max(1, Math.floor((width - 2 * EDGE) / unit));
    const back = { v0: depth - EDGE - VAN_AISLE, v1: depth - EDGE };
    const count = Math.max(0, Math.floor((back.v0 - APRON) / VAN_BAY_W));
    const bays = { v0: APRON + (back.v0 - APRON - count * VAN_BAY_W) / 2, v1: 0 };
    bays.v1 = bays.v0 + count * VAN_BAY_W;
    out = { lot: lot.id, fx, fy, ax, ay, ox, oy, width, depth, aisles: [], rows: [], bays, back, all: [] };
    const f = out;
    let u = -n * unit / 2;
    for (let k = 0; k < n; k++, u += unit) {
      // In at the right-hand gate, out at the left (round the back between them); one aisle: both.
      f.aisles.push({ u: u + VAN_BAY_D + VAN_AISLE / 2, way: n === 1 ? 'both' : k === n - 1 ? 'in' : k === 0 ? 'out' : 'both' });
      for (const [u0, face] of [[u, 1], [u + VAN_BAY_D + VAN_AISLE, -1]] as const) {
        const letter = String.fromCharCode(65 + f.rows.length), mid = u0 + VAN_BAY_D / 2;
        const angle = Math.atan2(ay * face, ax * face);
        const row = { u0, u1: u0 + VAN_BAY_D, letter, face, bays: [] as VanBay[] };
        for (let i = 0; i < count; i++) row.bays.push({ ...fleetAt(f, mid, bays.v0 + (i + 0.5) * VAN_BAY_W), angle, label: `${letter}${i + 1}` });
        f.rows.push(row);
        f.all.push(...row.bays);
      }
    }
  }
  cache.set(lot, out);
  return out;
}

/** Every van lot in a city. */
export function fleetLots(lots: Lot[]): FleetLayout[] {
  return lots.flatMap((l) => { const f = fleetLayout(l); return f ? [f] : []; });
}
