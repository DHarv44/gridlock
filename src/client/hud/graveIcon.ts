// Where your things lie after you died (GearView.grave): a headstone on the radar and the city map.

export const GRAVE_COLOR = '#d9d4c4';

/** A small headstone centered on (x, y), `k` times the radar size. */
export function graveMark(ctx: CanvasRenderingContext2D, x: number, y: number, k = 1): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.beginPath();
  ctx.moveTo(-5, 7); ctx.lineTo(-5, -2); ctx.arc(0, -2, 5, Math.PI, 0); ctx.lineTo(5, 7); ctx.closePath();
  ctx.fillStyle = GRAVE_COLOR; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.fill(); ctx.stroke();
  ctx.strokeStyle = '#3a372f'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(0, -4); ctx.lineTo(0, 4); ctx.moveTo(-2.6, -1.4); ctx.lineTo(2.6, -1.4); ctx.stroke();
  ctx.restore();
}
