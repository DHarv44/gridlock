import type { YouState } from '../../shared/protocol';
import { feederRoute } from '../../shared/world/busRoute';
import type { City } from '../../shared/world/cityTypes';

export const BUS_COLOR = '#3ce6d0', TRAIN_COLOR = '#ffa252';
export function drawTransit(ctx: CanvasRenderingContext2D, city: City, live: YouState['transit'],
  project: (x: number, y: number) => readonly [number, number], small: boolean,
  hidden?: ReadonlySet<string>, pins?: { x: number; y: number; label: string }[]) {
  const route = feederRoute(city);
  ctx.save();
  if (route && !hidden?.has('busRoute')) {
    ctx.beginPath();
    route.path.forEach((p, i) => {
      const [x,y] = project(p.x, p.y);
      if (i) ctx.lineTo(x,y); else ctx.moveTo(x,y);
    });
    ctx.closePath(); ctx.lineJoin = 'round'; ctx.lineWidth = small ? 2 : 4;
    ctx.strokeStyle = '#153936'; ctx.stroke();
    ctx.strokeStyle = BUS_COLOR; ctx.lineWidth = small ? 1 : 2; ctx.stroke();
  }
  function mark(x: number, y: number, color: string, symbol: string, label: string) {
    const [px, py] = project(x,y), radius = symbol ? (small ? 5 : 9) : (small ? 2 : 4);
    ctx.fillStyle = color; ctx.strokeStyle = '#13191d'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(px, py, radius, 0, 2*Math.PI); ctx.fill(); ctx.stroke();
    if (symbol) {
      ctx.fillStyle = '#101820'; ctx.font = 'bold ' + (small ? 8 : 12) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(symbol, px, py);
    }
    pins?.push({ x: px, y: py, label });
  }
  if (!hidden?.has('busStops')) for (const p of route?.stops ?? []) mark(p.x,p.y,BUS_COLOR,'',p.name);
  const line = lineName(city);
  if (!hidden?.has('buses')) for (const [x,y] of live?.buses ?? []) mark(x,y,BUS_COLOR,'B',`${line} feeder bus`);
  if (!hidden?.has('trains')) for (const [x,y] of live?.trains ?? []) mark(x,y,TRAIN_COLOR,trainGlyph(city),`${line} train`);
  ctx.restore();
}

/** The railway line's name (RailSpec.line: "L"), and the letter that marks its trains. */
export const lineName = (city: City): string => city.railway?.spec.line ?? '';
export const trainGlyph = (city: City): string => lineName(city).charAt(0) || 'T';
