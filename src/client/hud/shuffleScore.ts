// The shuffleboard's players and tray (hud/shuffleCanvas.ts draws them, shuffleDraw.ts lays them
// out), CSS pixels. Over the board, a card a side (seatCards.ts): avatar, name, rating, score in the
// side's colour, the hammer; the frame along the top. The tray, under the board: each side's weights
// still to throw, the thrown ones' places empty.
import { PER_SIDE, TARGET } from '../../shared/games/shuffleRules';
import type { BarMatchView, ShuffleView } from '../../shared/protocol';
import { SIDE_COLOR } from './shuffleDraw';
import { drawSeatCards } from './seatCards';

/** The players' cards, `w` wide, at `y`, `h` tall. */
export function drawPlayers(g: CanvasRenderingContext2D, w: number, y: number, h: number, b: BarMatchView, v: ShuffleView | null): void {
  if (h < 36) return;
  const live = !b.waiting && !b.over;
  drawSeatCards(g, w / 2, y, Math.min(w - 32, 640), h, b, [0, 1].map((i) => ({
    score: v ? String(v.score[i]) : '', colour: SIDE_COLOR[i],
    extra: v && live && v.first !== i ? (gg: CanvasRenderingContext2D, x: number, yy: number) => {
      gg.font = `700 ${Math.round(h * 0.17)}px system-ui, sans-serif`; gg.fillStyle = 'rgba(255,211,79,0.8)'; gg.textAlign = 'left';
      gg.fillText('HAMMER', x, yy);
    } : undefined,
  })));
}

/** The frame being played, under what's said along the top. */
export function frameLine(v: ShuffleView | null): string {
  return v ? `Frame ${v.frame} · first to ${TARGET}` : '';
}

/** A weight seen from above: chrome, its side's cap. */
function weight(g: CanvasRenderingContext2D, x: number, y: number, r: number, colour: string): void {
  const chrome = g.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
  chrome.addColorStop(0, '#f4f6f8'); chrome.addColorStop(0.6, '#9aa1a9'); chrome.addColorStop(1, '#5d636b');
  g.fillStyle = chrome; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  const cap = g.createRadialGradient(x - r * 0.25, y - r * 0.3, r * 0.05, x, y, r * 0.72);
  cap.addColorStop(0, 'rgba(255,255,255,0.55)'); cap.addColorStop(0.4, colour); cap.addColorStop(1, colour);
  g.fillStyle = cap; g.beginPath(); g.arc(x, y, r * 0.72, 0, Math.PI * 2); g.fill();
}

/** The tray under the board, its middle at `y`: each side's weights left to throw this frame. */
export function drawTray(g: CanvasRenderingContext2D, w: number, y: number, v: ShuffleView | null): void {
  if (!v) return;
  const r = 10, step = 26, group = step * PER_SIDE, gap = 44;
  [0, 1].forEach((i) => {
    const left = PER_SIDE - Math.floor((v.thrown + (i === v.first ? 1 : 0)) / 2);
    const x0 = w / 2 + (i ? gap / 2 : -gap / 2 - group);
    for (let n = 0; n < PER_SIDE; n++) {
      const x = x0 + step * (n + 0.5);
      if (n < left) weight(g, x, y, r, SIDE_COLOR[i]);
      else { g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); }
    }
  });
}
