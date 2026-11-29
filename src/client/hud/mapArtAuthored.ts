// The city map image for a hand-made map (world/authored.ts): its water, ground patches muted,
// turned buildings, and roads at any angle, dirt ones in a dust colour. bakeCityMap calls it in
// place of the grid city's drawing.
import type { CityMap } from '../../shared/world/city';
import { obbCorners, type Pt } from '../../shared/world/mapTypes';

const COL = { water: '#0e2431', building: 'rgba(0,0,0,0.38)', paved: '#4b525e', brick: '#5a4440', dirt: '#5a5040' };

function poly(ctx: CanvasRenderingContext2D, pts: Pt[]): void {
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
  ctx.closePath();
  ctx.fill();
}

/** Draws in map metres (the caller has scaled the context). */
export function drawAuthoredMap(ctx: CanvasRenderingContext2D, map: CityMap): void {
  const city = map.city, a = city.authored!;
  ctx.globalAlpha = 0.35;
  for (const g of a.map.ground ?? []) { ctx.fillStyle = g.color; poly(ctx, g.poly); }
  ctx.globalAlpha = 1;
  ctx.fillStyle = COL.water;
  for (const w of a.water) poly(ctx, w);
  ctx.fillStyle = COL.building;
  for (const b of city.buildings) if (b.obb) poly(ctx, obbCorners(b.obb));
  for (const s of city.segs) {
    ctx.strokeStyle = COL[s.surface ?? 'paved'];
    ctx.lineWidth = s.width;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(s.x0, s.y0); ctx.lineTo(s.x1, s.y1); ctx.stroke();
  }
}
