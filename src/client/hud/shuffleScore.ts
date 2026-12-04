// The shuffleboard's scoreboard and tray (hud/shuffleCanvas.ts draws them, shuffleDraw.ts lays them
// out), CSS pixels. The scoreboard is the one a bar hangs over its table: a walnut box with a row of
// fifteen lamps a side, lit up to that side's score, the score big at the end of the row, who's up
// marked, who has the hammer; under the rows, the frames so far, each with what it scored. The tray,
// under the board: each side's weights still to throw, the thrown ones' places empty.
import { PER_SIDE, TARGET } from '../../shared/games/shuffleRules';
import type { BarMatchView, ShuffleView } from '../../shared/protocol';
import { SIDE_COLOR } from './shuffleDraw';

const UP = '#ffd34f', DIM = 'rgba(236,240,245,0.42)';
const FONT = 'system-ui, sans-serif';

function panel(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const wood = g.createLinearGradient(0, y, 0, y + h);
  wood.addColorStop(0, '#4a2e1b'); wood.addColorStop(1, '#25160c');
  g.fillStyle = wood; g.beginPath(); g.roundRect(x, y, w, h, 6); g.fill();
  const face = g.createLinearGradient(0, y, 0, y + h);
  face.addColorStop(0, '#15171a'); face.addColorStop(1, '#0b0c0e');
  g.fillStyle = face; g.beginPath(); g.roundRect(x + 7, y + 7, w - 14, h - 14, 3); g.fill();
  g.strokeStyle = 'rgba(196,160,98,0.45)'; g.lineWidth = 1; g.stroke();
}

/** A lamp on the row: lit in the side's colour (the score's own brighter, glowing), or dark. */
function lamp(g: CanvasRenderingContext2D, x: number, y: number, r: number, n: number, colour: string, lit: boolean, at: boolean): void {
  g.save();
  if (lit) {
    if (at) { g.shadowColor = colour; g.shadowBlur = r * 1.6; }
    const glow = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    glow.addColorStop(0, at ? '#ffffff' : 'rgba(255,255,255,0.75)'); glow.addColorStop(0.35, colour); glow.addColorStop(1, colour);
    g.fillStyle = glow;
  } else g.fillStyle = '#1d1f23';
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.restore();
  g.strokeStyle = lit ? 'rgba(255,255,255,0.25)' : '#2c2f35'; g.lineWidth = 1; g.stroke();
  g.fillStyle = lit ? '#fff' : '#545a63'; g.font = `700 ${Math.round(r * 0.95)}px ${FONT}`;
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), x, y + 0.5);
}

/** The scoreboard, `w` wide, at `y`, `h` tall. */
export function drawScoreboard(g: CanvasRenderingContext2D, w: number, y: number, h: number, b: BarMatchView, v: ShuffleView | null): void {
  if (h < 60) return;
  const pw = Math.min(w - 32, 880), x = (w - pw) / 2, k = h / 160;
  panel(g, x, y, pw, h);
  const fx = x + 7, fy = y + 7, fw = pw - 14, fh = h - 14;
  const tallyH = 30 * k, rowH = (fh - tallyH) / 2;
  const nameW = Math.min(200, fw * 0.24), scoreW = 64 * k + 10, trackX = fx + nameW, trackW = fw - nameW - scoreW;
  const live = !b.waiting && !b.over;
  [0, 1].forEach((i) => {
    const cy = fy + rowH * (i + 0.5), up = live && b.turn === i, colour = SIDE_COLOR[i];
    const score = v?.score[i] ?? 0;
    // Who: their side's colour down the edge (yellow while they're up), the name, the hammer.
    g.fillStyle = up ? UP : colour; g.fillRect(fx, cy - rowH * 0.36, 3, rowH * 0.72);
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillStyle = up ? UP : 'rgba(255,255,255,0.9)'; g.font = `600 ${Math.round(15 * k + 2)}px ${FONT}`;
    const name = b.names[i] ?? (b.waiting ? 'Waiting…' : '');
    const you = i === b.you ? ' (you)' : '';
    g.fillText(fit(g, name + you, nameW - 22), fx + 14, cy - 7 * k);
    const hammer = v && live && v.first !== i, games = b.wins[0] + b.wins[1] ? `${b.wins[i]} ${b.wins[i] === 1 ? 'game' : 'games'}` : '';
    g.font = `600 ${Math.round(9 * k + 2)}px ${FONT}`; g.fillStyle = DIM;
    g.fillText([hammer ? 'HAMMER' : '', games.toUpperCase()].filter(Boolean).join(' · '), fx + 14, cy + 11 * k);
    // The row of lamps.
    const step = trackW / TARGET, r = Math.min(step * 0.38, rowH * 0.3);
    for (let n = 1; n <= TARGET; n++) lamp(g, trackX + step * (n - 0.5), cy, r, n, colour, n <= score, n === score);
    // The score.
    g.textAlign = 'right'; g.fillStyle = colour; g.font = `800 ${Math.round(34 * k + 4)}px ${FONT}`;
    g.fillText(String(score), fx + fw - 12, cy + 1);
  });
  // The frames so far: what each scored, in the scorer's colour; the one being played.
  const ty = fy + fh - tallyH / 2;
  g.strokeStyle = 'rgba(255,255,255,0.07)'; g.beginPath(); g.moveTo(fx + 10, fy + rowH * 2); g.lineTo(fx + fw - 10, fy + rowH * 2); g.stroke();
  g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `600 ${Math.round(9 * k + 2)}px ${FONT}`; g.fillStyle = DIM;
  g.fillText('FRAMES', fx + 14, ty);
  const frames = v?.frames ?? [], col = 30 * k + 6, fit2 = Math.max(1, Math.floor((trackW - col) / col));
  const shown = frames.slice(-fit2), from = frames.length - shown.length;
  shown.forEach(([a, bb], j) => {
    const cx = trackX + col * (j + 0.5);
    g.textAlign = 'center';
    g.font = `500 ${Math.round(8 * k + 2)}px ${FONT}`; g.fillStyle = 'rgba(236,240,245,0.3)';
    g.fillText(String(from + j + 1), cx - 9 * k, ty);
    g.font = `700 ${Math.round(12 * k + 2)}px ${FONT}`;
    g.fillStyle = a ? SIDE_COLOR[0] : bb ? SIDE_COLOR[1] : DIM;
    g.fillText(a ? String(a) : bb ? String(bb) : '–', cx + 5 * k, ty);
  });
  g.textAlign = 'right'; g.font = `600 ${Math.round(9 * k + 2)}px ${FONT}`; g.fillStyle = DIM;
  if (v) g.fillText(`FRAME ${v.frame} · FIRST TO ${TARGET}`, fx + fw - 12, ty);
}

function fit(g: CanvasRenderingContext2D, s: string, w: number): string {
  if (g.measureText(s).width <= w) return s;
  while (s.length > 1 && g.measureText(`${s}…`).width > w) s = s.slice(0, -1);
  return `${s}…`;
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
