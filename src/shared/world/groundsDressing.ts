// A zoo's dressing and furniture (world/grounds.ts lays out its pens and barriers): the gate's arch
// and ticket booths, benches and planters round the entrance plaza, lamps down the promenade, a
// bench, trash can and exhibit sign in every viewing bay, each pen's dressing round its back and sides
// (outside the ground its animals roam), and the keepers' hut, hay and trough in their yard. Pure
// arithmetic: server and clients agree, so the benches are seats (world/seats.ts).
import type { ServiceSpec } from '../packs/types';
import type { Frame, Grounds } from './grounds';
import { stallSlots } from './groundsStalls';

type Exhibit = NonNullable<ServiceSpec['exhibits']>[number];
interface Dims { L: number; D: number; mid: number; pv0: number; pv1: number; k0: number; yv0: number; entry: number; keep: number; margin: number }
interface Span { u0: number; u1: number; v0: number; v1: number; back: boolean; e: Exhibit }

/** Promenade lamps: one every this far (m), alternating sides. */
const LAMP_EVERY = 16;

export function dressGrounds(g: Grounds, f: Frame, d: Dims, pens: Span[]): void {
  const { L, D, mid, pv0, pv1, k0, yv0, keep, margin } = d;
  const prop = (id: string, u: number, v: number, du: number, dv: number, s?: number) => {
    const p = f.pt(u, v);
    g.props.push({ id, ...p, angle: f.ang(du, dv), ...(s ? { s } : {}) });
  };
  const piece = (kind: 'bench' | 'lamp' | 'bin' | 'planter', u: number, v: number, du: number, dv: number, r?: number) =>
    g.pieces.push({ kind, ...f.pt(u, v), angle: f.ang(du, dv), ...(r ? { r } : {}) });

  // The gate (its name board facing the street), a ticket booth either side facing the way in.
  prop('zoo_gate', mid, 0.25, 0, -1);
  for (const s of [-1, 1]) {
    prop('ticket_booth', mid + s * 8.2, 4.6, -s, 0);
    piece('planter', mid + s * 7.6, 8.2, 0, 1, 1.1);
    piece('bench', mid + s * 9.4, 8.1, 0, -1);
    piece('bin', mid + s * 6.6, 2.2, 0, 1);
    piece('lamp', mid + s * 6.3, 4.2, -s, 0);
  }

  // Down the promenade: lamps in the planted strips, alternating sides; the stands' slots between them.
  const lamps: { u: number; dv: number }[] = [];
  for (let u = margin + 6, k = 0; u < L - margin - 4; u += LAMP_EVERY / 2, k++) {
    if (Math.abs(u - mid) < 6) continue;
    piece('lamp', u, k % 2 ? pv0 + 1.4 : pv1 - 1.4, 0, k % 2 ? 1 : -1);
    lamps.push({ u, dv: k % 2 ? 1 : -1 });
  }
  g.stalls = stallSlots(f, d, pens, lamps);

  for (const p of pens) {
    const cu = (p.u0 + p.u1) / 2, dv = p.back ? -1 : 1, pub = p.back ? p.v0 : p.v1, rear = p.back ? p.v1 : p.v0;
    // The bay: a bench facing the pen, a trash can beside it, the sign by the barrier facing the walk.
    piece('bench', cu - 1.6, pub + dv * 2.6, 0, -dv);
    piece('bin', cu - 3.5, pub + dv * 2.6, 0, -dv);
    const sp = f.pt(cu + 2.9, pub + dv * 0.9);
    g.signs.push({ ...sp, angle: f.ang(0, dv), animal: p.e.animal });
    if (p.e.pool) continue;
    // The dressing: the back middle, the back corners, then along the sides, inside the fences.
    const w = p.u1 - p.u0, depth = p.v1 - p.v0, inward = -dv;
    const slots: [number, number, number, number][] = [
      [cu, rear + inward * -2.5, 0, dv],
      [p.u0 + 3.2, rear + inward * -3.2, 1, dv * 0.6],
      [p.u1 - 3.2, rear + inward * -3.2, -1, dv * 0.6],
      [p.u0 + 1.4, rear + dv * depth * 0.5, 0, 1],
      [p.u1 - 1.4, rear + dv * depth * 0.45, 0, 1],
    ];
    (p.e.dressing ?? []).forEach((id, k) => {
      const s = slots[k];
      if (!id || !s) return;
      // A shelter spans the back to its pen's width (built 6.5 m wide), its open front to the pen.
      if (id === 'shelter') { prop(id, s[0], s[1], 0, dv, Math.min(1.4, (w - 4) / 6.5)); return; }
      prop(id, s[0], s[1], s[2] || 0.3, s[3] || 1);
    });
  }

  // The keepers' yard: their hut facing the promenade, hay by it, a trough and a log pile.
  const ku = k0 + keep / 2;
  prop('keeper_hut', ku + 2.5, D - margin - 4, 0, -1);
  prop('hay', k0 + 3, D - margin - 2.5, 1, 0);
  prop('hay', k0 + 3, D - margin - 5.2, 1, 0.2);
  prop('trough', k0 + 2.2, yv0 + 5, 1, 0);
  piece('lamp', ku - 3.6, yv0 + 1.2, 0, -1);
}
