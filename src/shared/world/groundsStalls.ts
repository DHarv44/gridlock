// A zoo's stand slots (docs/ZOO.md slice 4; world/grounds.ts lays out the promenade): in the planted
// strips either side of the promenade's paving, their fronts at its edge, facing the walk. They keep
// clear of the viewing bays, the entrance and yard paths, the lamps and the ends, a good stride
// apart. Pure arithmetic, so server and clients agree on them (the stands collide).
import type { Frame } from './grounds';

/** A slot's clear width along the strip, how deep a stand is (its front at the paving), and the
 *  least distance between two slots' middles on one side (m). */
export const STALL_W = 4, STALL_D = 2.3, STALL_EVERY = 10;

interface Side { v: number; dv: number; blocked: [number, number][] }

/** The slots, front strip then back, each in order along the promenade. `lamps`: each strip lamp's
 *  u and side (+1 the front strip's, -1 the back's). */
export function stallSlots(f: Frame, d: { L: number; mid: number; pv0: number; pv1: number; k0: number; keep: number; margin: number },
  pens: { u0: number; u1: number; back: boolean }[], lamps: { u: number; dv: number }[]): { x: number; y: number; angle: number }[] {
  const { L, mid, pv0, pv1, k0, keep, margin } = d;
  // A stand's middle sits STALL_D/2 in from the paving's edge.
  const front: Side = { v: pv0 + 4 - STALL_D / 2 - 0.05, dv: 1, blocked: [[mid - 6, mid + 6]] };
  const back: Side = { v: pv1 - 4 + STALL_D / 2 + 0.05, dv: -1, blocked: [[k0 + keep / 2 - 3.5, k0 + keep / 2 + 3.5]] };
  for (const p of pens) {
    const cu = (p.u0 + p.u1) / 2;
    (p.back ? back : front).blocked.push([cu - 5, cu + 5]); // its viewing bay, and a step
  }
  for (const l of lamps) (l.dv > 0 ? front : back).blocked.push([l.u - 1.4, l.u + 1.4]);
  const out: { x: number; y: number; angle: number }[] = [];
  for (const s of [front, back]) {
    let last = -Infinity;
    for (let u = margin + 1 + STALL_W / 2; u <= L - margin - 1 - STALL_W / 2; u += 0.5) {
      if (u - last < STALL_EVERY) continue;
      if (s.blocked.some(([a, b]) => u + STALL_W / 2 > a && u - STALL_W / 2 < b)) continue;
      out.push({ ...f.pt(u, s.v), angle: f.ang(0, s.dv) });
      last = u;
    }
  }
  return out;
}
