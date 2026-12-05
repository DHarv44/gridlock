import { type PaintContext } from './paintCanvas';
// An airport's paving on the ground canvas (groundPaint.ts calls this; the layout: world/airportLots.ts):
// the apron in concrete slabs, the taxiways in asphalt with their yellow centerlines, and the runway:
// its edge lines and centerline dashes, the threshold bars, the end's number to be read on the way in,
// the aiming-point blocks, and the blast pad between its sea end and the water. On the apron, each
// stand's lead-in line, its stop bar and its number.
import type { Rect } from '../../shared/math';
import type { City } from '../../shared/world/cityTypes';
import type { Airport } from '../../shared/world/airportLots';

const APRON = '#9b9a94', TAXI = '#3f4247', RUNWAY = '#35383c', WHITE = '#ecebe6', YELLOW = '#e2b93b';

export function paintAirports(ctx: PaintContext, city: City, inView: (x0: number, y0: number, x1: number, y1: number) => boolean): void {
  for (const a of city.airports ?? []) if (inView(a.site.x0, a.site.y0, a.site.x1, a.site.y1)) paintAirport(ctx, a, inView);
}

function paintAirport(ctx: PaintContext, a: Airport, inView: (x0: number, y0: number, x1: number, y1: number) => boolean): void {
  const fill = (r: Rect, c: string) => { if (inView(r.x0, r.y0, r.x1, r.y1)) { ctx.fillStyle = c; ctx.fillRect(r.x0, r.y0, r.x1 - r.x0, r.y1 - r.y0); } };
  // The apron's slabs, 7.5 m square.
  fill(a.apron, APRON);
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  const r = a.apron;
  for (let x = r.x0 + 7.5; x < r.x1; x += 7.5) ctx.fillRect(x, r.y0, 0.1, r.y1 - r.y0);
  for (let y = r.y0 + 7.5; y < r.y1; y += 7.5) ctx.fillRect(r.x0, y, r.x1 - r.x0, 0.1);
  for (const t of a.taxiways) fill(t, TAXI);
  // Their centerlines, down the long way of each.
  ctx.fillStyle = YELLOW;
  for (const t of a.taxiways) {
    const cx = (t.x0 + t.x1) / 2, cy = (t.y0 + t.y1) / 2;
    if (t.x1 - t.x0 > t.y1 - t.y0) ctx.fillRect(t.x0, cy - 0.15, t.x1 - t.x0, 0.3);
    else ctx.fillRect(cx - 0.15, t.y0, 0.3, t.y1 - t.y0);
  }
  const [p, q] = a.ends, len = Math.hypot(q.x - p.x, q.y - p.y), w = a.axis === 'ns' ? a.runway.x1 - a.runway.x0 : a.runway.y1 - a.runway.y0;
  if (inView(a.runway.x0 - 20, a.runway.y0 - 20, a.runway.x1 + 20, a.runway.y1 + 20)) runway(ctx, p, len, w, true);
  if (inView(a.runway.x0 - 20, a.runway.y0 - 20, a.runway.x1 + 20, a.runway.y1 + 20)) runway(ctx, q, len, w, false);
  stands(ctx, a);
}

/** Half the runway's markings, in a frame from one end (x inland along it, y across): its half of the
 *  edge lines and centerline, and that end's threshold, number and aiming point. `sea`: the blast pad. */
function runway(ctx: PaintContext, e: Airport['ends'][0], len: number, w: number, sea: boolean): void {
  ctx.save();
  ctx.translate(e.x, e.y);
  ctx.rotate(Math.atan2(e.fy, e.fx));
  const half = len / 2, hw = w / 2;
  ctx.fillStyle = RUNWAY; ctx.fillRect(0, -hw, half + 0.1, w);
  // The blast pad: paved out to the sea wall, yellow chevrons pointing at the threshold.
  if (sea) {
    ctx.fillStyle = TAXI; ctx.fillRect(-14, -hw, 14, w);
    ctx.strokeStyle = YELLOW; ctx.lineWidth = 0.6;
    for (const x of [-4, -10]) { ctx.beginPath(); ctx.moveTo(x - 6, -hw + 1); ctx.lineTo(x, 0); ctx.lineTo(x - 6, hw - 1); ctx.stroke(); }
  }
  ctx.fillStyle = WHITE;
  ctx.fillRect(0, -hw + 0.6, half, 0.9); ctx.fillRect(0, hw - 1.5, half, 0.9);
  for (let x = 70; x < half; x += 50) ctx.fillRect(x, -0.45, Math.min(30, half - x), 0.9);
  // The threshold: bars either side of the center, then the end's number, then the aiming point.
  for (let k = 0; k < 6; k++) { const y = 2 + k * 2.8; ctx.fillRect(4, y, 28, 1.6); ctx.fillRect(4, -y - 1.6, 28, 1.6); }
  ctx.fillRect(1.5, -hw + 0.6, 1.2, w - 1.2);
  ctx.save();
  ctx.translate(50, 0);
  ctx.rotate(Math.PI / 2);
  ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(e.num, 0, 0);
  ctx.restore();
  ctx.fillRect(110, 3, 36, 5); ctx.fillRect(110, -8, 36, 5);
  ctx.restore();
}

/** Each stand's lead-in line off the taxiway, its stop bar at the nose and its number beside it. */
function stands(ctx: PaintContext, a: Airport): void {
  const depth = a.axis === 'ns' ? a.apron.x1 - a.apron.x0 : a.apron.y1 - a.apron.y0;
  for (const s of a.stands) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.angle);
    ctx.fillStyle = YELLOW;
    ctx.fillRect(-depth + 6, -0.15, depth - 6, 0.3);
    ctx.fillRect(-0.3, -2.5, 0.6, 5);
    ctx.font = 'bold 4px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.save(); ctx.translate(-6, 6); ctx.rotate(Math.PI / 2); ctx.fillText(String(s.n), 0, 0); ctx.restore();
    ctx.restore();
  }
}
