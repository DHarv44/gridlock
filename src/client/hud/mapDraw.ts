// The big map's drawing pieces (hud/bigMap.ts): a round glyph pin, the waypoint's teardrop, haloed
// text, the controller's crosshair and the hover label.
import { drawGlyph } from './mapGlyphs';
import type { Pin } from './mapClusters';

export const WAYPOINT_COLOR = '#ff4fd8';
export const FONT = 'Bahnschrift, "Segoe UI", sans-serif';

/** Round map pin with a glyph. */
export function pin(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, glyph: string, r = 9): void {
  ctx.fillStyle = color; ctx.strokeStyle = '#000'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  if (!glyph) return;
  drawGlyph(ctx, glyph, x, y, r, FONT);
}

/** Teardrop marker standing on (x, y). */
export function waypointPin(ctx: CanvasRenderingContext2D, x: number, y: number, k = 1, color = WAYPOINT_COLOR): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.bezierCurveTo(-3, -6, -9, -10, -9, -17); ctx.arc(0, -17, 9, Math.PI, 0); ctx.bezierCurveTo(9, -10, 3, -6, 0, 0);
  ctx.fillStyle = color; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, -17, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

export function halo(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.lineJoin = 'round';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}

export function crosshair(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x - 12, y); ctx.lineTo(x - 4, y); ctx.moveTo(x + 4, y); ctx.lineTo(x + 12, y);
  ctx.moveTo(x, y - 12); ctx.lineTo(x, y - 4); ctx.moveTo(x, y + 4); ctx.lineTo(x, y + 12); ctx.stroke();
}

/** The hover label of the pin nearest the mouse: one line, or several (a saloon: its name, then the
 *  games it deals, one to a line). */
export function tooltip(ctx: CanvasRenderingContext2D, pins: Pin[], m: { x: number; y: number }): void {
  let best: Pin | null = null, bd = 12;
  for (const p of pins) { const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < bd) { bd = d; best = p; } }
  if (!best) return;
  const lines = best.label.split('\n');
  ctx.font = `600 13px ${FONT}`;
  const tw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 16, th = 8 + lines.length * 17;
  ctx.fillStyle = 'rgba(11,13,16,0.92)';
  ctx.beginPath(); ctx.roundRect(best.x + 12, best.y - 10 - th, tw, th, 4); ctx.fill();
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  lines.forEach((l, i) => {
    ctx.fillStyle = i ? '#d9c79a' : '#fff';
    ctx.font = `${i ? 500 : 600} 13px ${FONT}`;
    ctx.fillText(l, best!.x + 20, best!.y - 10 - th + 12.5 + i * 17);
  });
}
