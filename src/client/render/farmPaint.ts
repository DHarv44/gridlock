import { type PaintContext } from './paintCanvas';
// Farms on the ground canvas (world/farms.ts; groundPaint.ts calls this): rich plowed & furrowed
// dark loamy soil beds (so winter & early-spring fields read as freshly plowed earth ready for
// planting, while 3D Corn, Wheat & Sunflowers grow out of the ridges from spring through autumn
// in render/farmCrops.ts); plus the farmyard's gravel, farmhouse lawn, and rutted gravel drive.
import { Rng } from '../../shared/rng';
import type { City } from '../../shared/world/cityTypes';
import { speckle } from './groundsPaint';

type R = { x0: number; y0: number; x1: number; y1: number };
const GRAVEL = '#9a917e', LAWN = '#6a9150', DRIVE = '#8a8170';
/** Rich plowed loamy farmland soil shades (slight natural moisture variation per field). */
const PLOWED_SOIL = ['#5b4632', '#523f2d', '#634c37', '#574330'];
/** The spacing of a field's plowed furrows (m) — matched by 3D crop rows in farmCrops.ts. */
export const FARM_ROW = 1.6;

export function paintFarms(ctx: PaintContext, city: City, inView: (x0: number, y0: number, x1: number, y1: number) => boolean): void {
  const fill = (r: R, c: string) => { ctx.fillStyle = c; ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); };
  for (const farm of city.farms ?? []) {
    const lot = city.lots[farm.lot].rect;
    if (!inView(lot.x0, lot.y0, lot.x1, lot.y1)) continue;
    farm.fields.forEach((f, k) => {
      const r = f.rect;
      if (!inView(r.x0, r.y0, r.x1, r.y1)) return;
      const soil = PLOWED_SOIL[(farm.lot * 7 + k * 3) % PLOWED_SOIL.length];
      fill(r, soil);
      // Tidy tractor headland border around the plowed field perimeter
      ctx.strokeStyle = 'rgba(34,24,14,0.34)';
      ctx.lineWidth = 0.65;
      ctx.strokeRect(r.x0 + 0.35, r.y0 + 0.35, r.x1 - r.x0 - 0.7, r.y1 - r.y0 - 0.7);
      // Alternating sunlit plowed ridge crests and deep dark furrow troughs every FARM_ROW meters
      const x0 = r.x0 + 0.7, y0 = r.y0 + 0.7, w = Math.max(0, r.x1 - r.x0 - 1.4), h = Math.max(0, r.y1 - r.y0 - 1.4);
      if (f.rowsX) {
        for (let y = y0; y < r.y1 - 0.7; y += FARM_ROW) {
          ctx.fillStyle = 'rgba(148,118,86,0.22)';
          ctx.fillRect(x0, y + FARM_ROW * 0.12, w, FARM_ROW * 0.34);
          ctx.fillStyle = 'rgba(26,17,9,0.38)';
          ctx.fillRect(x0, y + FARM_ROW * 0.56, w, FARM_ROW * 0.36);
        }
      } else {
        for (let x = x0; x < r.x1 - 0.7; x += FARM_ROW) {
          ctx.fillStyle = 'rgba(148,118,86,0.22)';
          ctx.fillRect(x + FARM_ROW * 0.12, y0, FARM_ROW * 0.34, h);
          ctx.fillStyle = 'rgba(26,17,9,0.38)';
          ctx.fillRect(x + FARM_ROW * 0.56, y0, FARM_ROW * 0.36, h);
        }
      }
      speckle(ctx, r, farm.lot * 977 + k * 31, undefined, 16);
    });
    if (farm.lawn) fill(farm.lawn, LAWN);
    if (farm.yard) { fill(farm.yard, GRAVEL); speckle(ctx, farm.yard, farm.lot * 389 + 5); }
    if (farm.drive) fill(farm.drive, DRIVE);
    // Wheel ruts down the drive.
    if (farm.drive) {
      const d = farm.drive, alongY = d.y1 - d.y0 > d.x1 - d.x0, rng = new Rng(farm.lot);
      ctx.fillStyle = 'rgba(50,40,25,0.25)';
      for (const s of [-0.85, 0.85]) {
        const off = s + rng.range(-0.1, 0.1);
        if (alongY) ctx.fillRect((d.x0 + d.x1) / 2 + off - 0.25, d.y0, 0.5, d.y1 - d.y0);
        else ctx.fillRect(d.x0, (d.y0 + d.y1) / 2 + off - 0.25, d.x1 - d.x0, 0.5);
      }
    }
  }
}
