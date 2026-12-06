import { type PaintContext } from './paintCanvas';
// Farms on the ground canvas (world/farms.ts; groundPaint.ts calls this): each field its crop's
// color in rows running back from the road, a darker furrow between; the farmyard's gravel, the
// farmhouse's lawn and the drive in from the road.
import { Rng } from '../../shared/rng';
import type { City } from '../../shared/world/cityTypes';
import { speckle } from './groundsPaint';

type R = { x0: number; y0: number; x1: number; y1: number };
const GRAVEL = '#9a917e', LAWN = '#6a9150', DRIVE = '#8a8170';
/** The spacing of a field's rows (m). */
const ROW = 1.6;

export function paintFarms(ctx: PaintContext, city: City, inView: (x0: number, y0: number, x1: number, y1: number) => boolean): void {
  const fill = (r: R, c: string) => { ctx.fillStyle = c; ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); };
  for (const farm of city.farms ?? []) {
    const lot = city.lots[farm.lot].rect;
    if (!inView(lot.x0, lot.y0, lot.x1, lot.y1)) continue;
    farm.fields.forEach((f, k) => {
      const r = f.rect;
      if (!inView(r.x0, r.y0, r.x1, r.y1)) return;
      fill(r, f.crop);
      // The rows: a darker furrow every ROW meters, along the field's run.
      ctx.fillStyle = 'rgba(40,30,15,0.22)';
      if (f.rowsX) for (let y = r.y0 + ROW / 2; y < r.y1; y += ROW) ctx.fillRect(r.x0, y, r.x1 - r.x0, ROW * 0.35);
      else for (let x = r.x0 + ROW / 2; x < r.x1; x += ROW) ctx.fillRect(x, r.y0, ROW * 0.35, r.y1 - r.y0);
      speckle(ctx, r, farm.lot * 977 + k * 31, undefined, 14);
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
