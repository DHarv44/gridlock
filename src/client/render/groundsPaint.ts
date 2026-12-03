// A zoo's grounds on the ground canvas (world/grounds.ts; groundPaint.ts calls this): the paved
// promenade and the path in from the gate, each pen's own floor with a little texture, and a pool
// where an exhibit has one.
import { Rng } from '../../shared/rng';
import type { City } from '../../shared/world/cityTypes';

type R = { x0: number; y0: number; x1: number; y1: number };
const PAVING = '#c2b69a', POOL = '#3f8fb0', POOL_EDGE = '#d9d4c4';

/** Flecks of a darker and lighter shade over a floor: dry tufts on sand, stones on rock. */
function speckle(ctx: CanvasRenderingContext2D, r: R, seed: number): void {
  const rng = new Rng(seed);
  const n = Math.min(600, Math.floor(((r.x1 - r.x0) * (r.y1 - r.y0)) / 4));
  for (let k = 0; k < n; k++) {
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(0,0,0,0.12)' : 'rgba(255,250,230,0.12)';
    const s = rng.range(0.3, 1.2);
    ctx.fillRect(rng.range(r.x0, r.x1 - s), rng.range(r.y0, r.y1 - s), s, s);
  }
}

export function paintGrounds(ctx: CanvasRenderingContext2D, city: City, inView: (x0: number, y0: number, x1: number, y1: number) => boolean): void {
  const fill = (r: R, c: string) => { ctx.fillStyle = c; ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); };
  for (const g of city.grounds ?? []) {
    const z = g.rect;
    if (!inView(z.x0, z.y0, z.x1, z.y1)) continue;
    // The park's lawn stays between the pens; its own cross paths and fountain don't run through.
    fill(z, '#5c8a43');
    for (const p of g.paths) fill(p, PAVING);
    g.pens.forEach((pen, k) => {
      fill(pen.rect, pen.ground);
      speckle(ctx, pen.rect, g.place * 977 + k * 131 + 5);
      if (!pen.pool) return;
      const q = pen.pool;
      fill({ x0: q.x0 - 0.4, y0: q.y0 - 0.4, x1: q.x1 + 0.4, y1: q.y1 + 0.4 }, POOL_EDGE);
      fill(q, POOL);
    });
  }
}
