// The road crews' trucks out on the streets on the maps (YouState.works: server systems/roadCrew.ts
// worksPositions): a plow or a sweeper as it drives, a truck behind an angled blade in amber on a
// dark disc, its own name on the big map's hover. The legend switches them off as 'works'.
import { VEHICLES } from '../../shared/packs';
import type { YouState } from '../../shared/protocol';

export const WORKS_COLOR = '#ffae1a';

/** The marker, `size` px across, centered on (x, y). */
function worksGlyph(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.save(); ctx.translate(x, y); ctx.scale(size / 24, size / 24);
  ctx.fillStyle = '#17212b'; ctx.strokeStyle = WORKS_COLOR; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, 2 * Math.PI); ctx.fill(); ctx.stroke();
  ctx.fillStyle = WORKS_COLOR;
  // The truck: its body and cab, the wheels under it.
  ctx.fillRect(-6, -2, 9, 5); ctx.fillRect(3, -5, 3, 8);
  for (const dx of [-4, 3]) { ctx.beginPath(); ctx.arc(dx, 4.5, 2, 0, 2 * Math.PI); ctx.fill(); }
  // The blade out front, angled.
  ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(7.5, -6); ctx.lineTo(9.5, 5); ctx.stroke();
  ctx.restore();
}

/** The legend's icon for them. */
export function worksIcon(): HTMLElement {
  const cv = document.createElement('canvas'); cv.width = cv.height = 24;
  cv.className = 'ml-icon ml-canvas';
  worksGlyph(cv.getContext('2d')!, 12, 12, 24);
  return cv;
}

/** Every one on a map: `small` on the radar; `pins` (the big map) gets each one's hover label. */
export function drawWorks(ctx: CanvasRenderingContext2D, live: YouState['works'],
  project: (x: number, y: number) => readonly [number, number], small: boolean,
  pins?: { x: number; y: number; label: string }[]): void {
  for (const [wx, wy, type] of live ?? []) {
    const [x, y] = project(wx, wy);
    worksGlyph(ctx, x, y, small ? 13 : 20);
    pins?.push({ x, y, label: `${VEHICLES[type]?.name ?? 'Road crew'}, out on the streets` });
  }
}
