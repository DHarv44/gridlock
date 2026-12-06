import { type PaintContext } from './paintCanvas';
// A zoo's grounds (and a ranch's: paintRanch) on the ground canvas (world/grounds.ts; groundPaint.ts calls this): lawn between
// everything, a planted bed along the outside of each pen's viewing barrier, the paving (entrance
// plaza and path, promenade, viewing bays), the keepers' concrete yard, each pen's own floor with a
// little texture, and a pool where an exhibit has one.
import { Rng } from '../../shared/rng';
import type { City } from '../../shared/world/cityTypes';
import type { Grounds } from '../../shared/world/grounds';

type R = { x0: number; y0: number; x1: number; y1: number };
const PAVING = '#c2b69a', BED = '#4a3a2a', YARD = '#9a978e';
export const POOL = '#3f8fb0', POOL_EDGE = '#d9d4c4';
const FLOWERS = ['#c23b3b', '#e8c040', '#efece4', '#8a55a8', '#3f6b2e', '#355f28'];

/** Flecks of a darker and lighter shade over a floor: dry tufts on sand, stones on rock. */
export function speckle(ctx: PaintContext, r: R, seed: number, colours?: string[], per = 4): void {
  const rng = new Rng(seed);
  const n = Math.min(900, Math.floor(((r.x1 - r.x0) * (r.y1 - r.y0)) / per));
  for (let k = 0; k < n; k++) {
    ctx.fillStyle = colours ? rng.pick(colours) : rng.chance(0.5) ? 'rgba(0,0,0,0.12)' : 'rgba(255,250,230,0.12)';
    // Flowers are small; tufts and stones bigger.
    const s = colours ? rng.range(0.12, 0.3) : rng.range(0.3, 1.2);
    ctx.fillRect(rng.range(r.x0, r.x1 - s), rng.range(r.y0, r.y1 - s), s, s);
  }
}

export function paintGrounds(ctx: PaintContext, city: City, inView: (x0: number, y0: number, x1: number, y1: number) => boolean): void {
  const fill = (r: R, c: string) => { ctx.fillStyle = c; ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); };
  for (const g of city.grounds ?? []) {
    const z = g.rect;
    if (!inView(z.x0, z.y0, z.x1, z.y1)) continue;
    if (g.kind === 'ranch') { paintRanch(ctx, g, fill); continue; }
    if (g.kind === 'works') { paintWorks(ctx, g, fill); continue; }
    if (g.kind === 'junkyard') { paintJunkyard(ctx, g, fill); continue; }
    // A city works yard (world/worksGrounds.ts): stained concrete wall to wall.
    if (g.kind === 'depot') { fill(g.rect, CONCRETE); speckle(ctx, g.rect, g.place * 457 + 7, STAIN, 1.5); continue; }
    // The park's lawn stays between the pens; its own cross paths and fountain don't run through.
    fill(z, '#5c8a43');
    g.pens.forEach((pen, k) => {
      // The bed along the outside of its viewing barrier.
      const r = pen.rect, fx = Math.round(Math.cos(pen.face)), fy = Math.round(Math.sin(pen.face)), d = 1.6;
      const bed = fx > 0 ? { x0: r.x1, x1: r.x1 + d, y0: r.y0, y1: r.y1 } : fx < 0 ? { x0: r.x0 - d, x1: r.x0, y0: r.y0, y1: r.y1 }
        : fy > 0 ? { x0: r.x0, x1: r.x1, y0: r.y1, y1: r.y1 + d } : { x0: r.x0, x1: r.x1, y0: r.y0 - d, y1: r.y0 };
      fill(bed, BED);
      speckle(ctx, bed, g.place * 613 + k * 29, FLOWERS, 0.06);
      // Marked as a flower bed (alpha 0.8): the ground's shader follows the seasons in it (seasonLook.ts).
      ctx.globalCompositeOperation = 'destination-out';
      fill(bed, 'rgba(0,0,0,0.2)');
      ctx.globalCompositeOperation = 'source-over';
    });
    fill(g.yard, YARD);
    speckle(ctx, g.yard, g.place * 389 + 1);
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

const PASTURE = '#6d9148', LAWN = '#5f9944', GRAVEL = '#a89d86', SAND = '#cbb791';

/** A ranch (world/ranch.ts): rough grass, the farmhouse's mown lawn, the gravel drive, yard and
 *  lane, each paddock's grass, the arena's and round pens' sand. */
function paintRanch(ctx: PaintContext, g: Grounds, fill: (r: R, c: string) => void): void {
  const s = g.place * 733;
  fill(g.rect, PASTURE);
  speckle(ctx, g.rect, s + 1, undefined, 6);
  const f = g.ranch!;
  fill(f.lawn, LAWN);
  for (const p of [g.yard, ...g.paths]) { fill(p, GRAVEL); speckle(ctx, p, s + 7); }
  g.pens.forEach((pen, k) => { fill(pen.rect, pen.ground); speckle(ctx, pen.rect, s + 31 * k + 3, undefined, 5); });
  fill(f.arena, SAND);
  speckle(ctx, f.arena, s + 11);
  ctx.fillStyle = SAND;
  for (const c of f.rounds) { ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.fill(); }
}

const SCRUB = '#6a7448', CONCRETE = '#8c8a82', STAIN = ['rgba(40,30,20,0.18)', 'rgba(20,20,20,0.14)', 'rgba(90,70,40,0.12)'];

/** A rendering works (world/knacker.ts): scrubby grass, the stained concrete yard and drive, each
 *  paddock's worn grass. */
function paintWorks(ctx: PaintContext, g: Grounds, fill: (r: R, c: string) => void): void {
  const s = g.place * 457;
  fill(g.rect, SCRUB);
  speckle(ctx, g.rect, s + 1, undefined, 5);
  for (const p of [g.yard, ...g.paths]) { fill(p, CONCRETE); speckle(ctx, p, s + 7, STAIN, 1.5); }
  g.pens.forEach((pen, k) => { fill(pen.rect, pen.ground); speckle(ctx, pen.rect, s + 31 * k + 3, undefined, 4); });
}

const DIRT = '#7d6f58', LANE_DIRT = '#8e8170', OIL = ['rgba(20,18,15,0.22)', 'rgba(60,40,20,0.16)', 'rgba(30,30,30,0.14)'];

/** A junkyard (world/junkyard.ts): oily packed dirt, its lanes worn lighter. */
function paintJunkyard(ctx: PaintContext, g: Grounds, fill: (r: R, c: string) => void): void {
  const s = g.place * 541;
  fill(g.rect, DIRT);
  speckle(ctx, g.rect, s + 1, OIL, 3);
  for (const p of g.paths) { fill(p, LANE_DIRT); speckle(ctx, p, s + 7); }
}
