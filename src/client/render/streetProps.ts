// Street furniture that stays put: the live traffic-light heads (render/signalHeads.ts), benches,
// bus shelters, the plaza fountain. Lamp posts, traffic-light posts, hydrants, bins and boxes can be
// knocked over: render/breakables.ts.
import type * as THREE from 'three';
import type { Rng } from '../../shared/rng';
import { rectContains } from '../../shared/math';
import type { City } from '../../shared/world/cityTypes';
import { ZONES } from '../../shared/packs';
import { groundAt } from '../../shared/world/terrain';
import { WORLD } from '../../shared/world/worldSpec';
import { Batch, lambert, UNIT } from './instancing';
import { type SignalGlow, SignalHeads, type View } from './signalHeads';

/** Newspaper and free-paper boxes: their makers' colours. */
const PAPER_BOXES = ['#b8261d', '#1f4f8f', '#d9a32a', '#2f6a3a', '#e8e4da', '#3a3a3e'];

export class StreetProps {
  /** The traffic lights' heads (render/signalHeads.ts; the posts and arms: render/breakables.ts). */
  private heads: SignalHeads | null = null;

  constructor(scene: THREE.Scene, private city: City, rng: Rng) {
    if (!WORLD.modern) return; // an older era: no modern street furniture
    const box = new Batch(UNIT.box(), lambert());
    this.heads = new SignalHeads(scene, city);
    this.sidewalkClutter(box, rng);
    this.parkFurniture(box, rng);
    box.build(scene);
  }

  /** Lights the traffic lights' lenses for the current server time; returns the lit ones on screen,
   *  for glows. */
  updateSignals(serverSeconds: number, view: View): SignalGlow[] {
    return this.heads?.update(serverSeconds, view) ?? [];
  }

  /** A traffic light knocked over (or stood up again): its heads go with it. */
  setSignalDown(k: number, down: boolean): void {
    this.heads?.setDown(k, down);
  }

  private sidewalkClutter(box: Batch, rng: Rng): void {
    for (const b of this.city.blocks) {
      const z = ZONES[b.zone];
      if (z.layout === 'park' || z.layout === 'compound' || !z.busy) continue;
      const r = b.rect;
      const edge = (inset: number) => {
        const side = Math.floor(rng.next() * 4), t = rng.range(0.15, 0.85);
        const x = side === 1 ? r.x1 - inset : side === 3 ? r.x0 + inset : r.x0 + (r.x1 - r.x0) * t;
        const y = side === 0 ? r.y0 + inset : side === 2 ? r.y1 - inset : r.y0 + (r.y1 - r.y0) * t;
        return { x, y, side };
      };
      // Bus shelter on busy blocks.
      if (rng.chance(0.25)) this.shelter(box, edge(1.1), r);
      // Newspaper boxes in a row at a corner or two, by the kerb.
      for (const [cx, cy, sx, sy] of [[r.x0, r.y0, 1, 1], [r.x1, r.y0, -1, 1], [r.x1, r.y1, -1, -1], [r.x0, r.y1, 1, -1]] as const) {
        if (!rng.chance(0.3)) continue;
        const alongX = rng.chance(0.5), n = rng.int(2, 3);
        for (let k = 0; k < n; k++) {
          const off = 3.2 + k * 0.62;
          const x = cx + sx * (alongX ? off : 0.75), y = cy + sy * (alongX ? 0.75 : off), g = groundAt(x, y);
          box.add(x, g, y, 0.5, 1.05, 0.5, rng.pick(PAPER_BOXES));
          box.add(x, g + 1.05, y, 0.54, 0.04, 0.54, '#2b2d30');
        }
      }
    }
  }

  private shelter(box: Batch, p: { x: number; y: number; side: number }, r: { x0: number; y0: number; x1: number; y1: number }): void {
    const along = p.side === 0 || p.side === 2;
    const L = 3.6, Dp = 1.4;
    const out = p.side === 0 ? -1 : p.side === 2 ? 1 : p.side === 1 ? 1 : -1;
    const bx = along ? p.x : p.x - out * 0.4, by = along ? p.y - out * 0.4 : p.y;
    // On the raised pavement (world/pavement.ts).
    const g = groundAt(bx, by);
    box.add(bx, g + 2.4, by, along ? L : Dp, 0.14, along ? Dp : L, '#d0d3d6');
    // Back panel away from the road, and a bench.
    const backX = along ? bx : bx - out * Dp / 2, backY = along ? by - out * Dp / 2 : by;
    box.add(backX, g, backY, along ? L : 0.08, 2.4, along ? 0.08 : L, '#7fa6c0');
    box.add(backX + (along ? 0 : out * 0.35), g, backY + (along ? out * 0.35 : 0), along ? L * 0.8 : 0.45, 0.5, along ? 0.45 : L * 0.8, '#5a4a3a');
    void r;
  }

  private parkFurniture(box: Batch, rng: Rng): void {
    for (const lot of this.city.lots) {
      if (lot.use !== 'park' && lot.use !== 'plaza') continue;
      const r = lot.rect;
      const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
      const n = lot.use === 'park' ? 10 : 3;
      for (let k = 0; k < n; k++) {
        // Benches beside the paths.
        const onX = rng.chance(0.5);
        const t = rng.range(0.1, 0.9);
        const x = onX ? r.x0 + (r.x1 - r.x0) * t : cx + (rng.chance(0.5) ? 3 : -3);
        const y = onX ? cy + (rng.chance(0.5) ? 3 : -3) : r.y0 + (r.y1 - r.y0) * t;
        // Not where the park's been fenced off for a zoo (world/grounds.ts).
        if (this.city.grounds?.some((g) => rectContains(g.rect, x, y, 1.5))) continue;
        box.add(x, 0, y, onX ? 1.8 : 0.5, 0.45, onX ? 0.5 : 1.8, '#6b4a30');
      }
      if (lot.use === 'plaza' && rng.chance(0.5)) {
        box.add(cx, 0, cy, 5, 0.6, 5, '#b8b4aa');
        box.add(cx, 0.6, cy, 4.2, 0.05, 4.2, '#4c7f9a');
      }
    }
  }
}
