import { heavyImpound, impound } from '../../shared/world/impound';
import type { City } from '../../shared/world/cityTypes';

const markerColor = (moving: boolean, heavy: boolean) => heavy ? (moving ? '#d599ff' : '#ad80f1') : (moving ? '#77edff' : '#ffcb57');
function truck(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, moving: boolean, heavy: boolean) {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 24, size / 24);
  ctx.fillStyle = '#17212b'; ctx.strokeStyle = markerColor(moving, heavy); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fillRect(-9, 1, 17, 3); ctx.fillRect(3, -4, 4, 5);
  ctx.beginPath(); ctx.moveTo(1, 1); ctx.lineTo(-7, -6); ctx.lineTo(-7, -1); ctx.lineTo(-9, -1); ctx.stroke();
  for (const dx of heavy ? [-7, -3, 5] : [-5, 5]) { ctx.beginPath(); ctx.arc(dx, 5, 2, 0, 2 * Math.PI); ctx.fill(); }
  ctx.restore();
}
export function yardIcon(moving = false, heavy = false) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 24;
  cv.className = 'ml-icon ml-canvas';
  truck(cv.getContext('2d')!, 12, 12, 24, moving, heavy);
  return cv;
}
export function drawYard(ctx: CanvasRenderingContext2D, city: City, project: (x: number, y: number) => readonly [number, number],
  small: boolean, pins?: { x: number; y: number; label: string }[], heavy = false) {
  const yard = heavy ? heavyImpound(city) : impound(city);
  if (!yard) return;
  const [x, y] = project(yard.x, yard.y);
  truck(ctx, x, y, small ? 13 : 23, false, heavy);
  pins?.push({ x, y, label: heavy ? 'Bayhaven Heavy Recovery Yard' : 'Bayhaven Vehicle Impound' });
}

export function drawTow(ctx: CanvasRenderingContext2D, live: import('../../shared/protocol').YouState['towTruck'],
  project: (x: number, y: number) => readonly [number, number], small: boolean,
  pins?: { x: number; y: number; label: string }[]) {
  if (!live) return;
  const [x, y] = project(live.x, live.y);
  truck(ctx, x, y, small ? 13 : 20, true, !!live.heavy);
  const name = live.heavy ? 'Heavy wrecker' : 'Tow truck';
  pins?.push({ x, y, label: name + (live.loaded ? ' — returning to impound' : ' — responding to pickup') });
}
