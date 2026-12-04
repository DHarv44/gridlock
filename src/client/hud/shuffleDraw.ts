// The shuffleboard table screen's layout (hud/shuffleCanvas.ts runs it): the scoreboard on top
// (shuffleScore.ts), the whole board under it, you throwing from the end on the left, and the weights
// still to throw in their tray under that; the board and weights are 3D (shuffleScene.ts), the hand on
// a weight drawn here. Board metres (games/shuffleboard.ts): x down the board, y across it.
import { L, W } from '../../shared/games/shuffleboard';
import { GUT, PIT } from './shuffleTable3d';

/** A view of the board: `s` pixels a metre, board x `x0` at screen `ox`, the middle line at `oy`. */
export interface BoardView { s: number; x0: number; x1: number; ox: number; oy: number }
export const toScreen = (v: BoardView, x: number, y: number) => ({ X: v.ox + (x - v.x0) * v.s, Y: v.oy + y * v.s });
export const toBoard = (v: BoardView, X: number, Y: number) => ({ x: v.x0 + (X - v.ox) / v.s, y: (Y - v.oy) / v.s });

export const SIDE_COLOR = ['#d8302a', '#2a62d8'];
export const SIDE_NAME = ['red', 'blue'];

/** The screen laid out (device px): the board's view, the scoreboard's box, the tray's middle line. */
export interface ShuffleLayout { full: BoardView; score: { y: number; h: number }; tray: number }

/** For a canvas this size (device pixels): the scoreboard (up to 160 px tall, 96 at least), the board
 *  as big as the rest allows, the tray; the lot in the middle of the room between what's said along
 *  the top and the foot. */
export function layout(cw: number, ch: number, dpr: number): ShuffleLayout {
  const pad = 16 * dpr, top = 34 * dpr, foot = 30 * dpr, gap = 14 * dpr, trayH = 34 * dpr;
  const fx0 = -0.12, fx1 = L + PIT + 0.06, tall = W + 2 * GUT + 0.08;
  const fs = Math.max(40, Math.min((cw - 2 * pad - 40 * dpr) / (fx1 - fx0), (ch - top - foot - 96 * dpr - trayH - 2 * gap) / tall));
  const boardH = tall * fs, room = ch - top - foot;
  const sbH = Math.max(0, Math.min(160 * dpr, room - boardH - trayH - 2 * gap));
  const y0 = top + Math.max(0, (room - (sbH + boardH + trayH + 2 * gap)) / 2);
  const boardTop = y0 + sbH + gap;
  return {
    full: { s: fs, x0: fx0, x1: fx1, ox: (cw - (fx1 - fx0) * fs) / 2, oy: boardTop + boardH / 2 },
    score: { y: y0, h: sbH },
    tray: boardTop + boardH + gap + trayH / 2,
  };
}


/** A right hand from above, reaching from your end: gripping a weight at (x, y) (fingers curled over
 *  its far edge, thumb along its side), or open over it. Board metres about the weight's middle. */
type Seg = [number, number, number, number, number];
const SLEEVE: Seg = [-0.27, 0, -0.16, 0, 0.068];
const WRIST: Seg = [-0.16, 0, -0.1, 0, 0.05];
const PALM = { x: -0.072, rx: 0.048, ry: 0.043 };
function handSegs(grip: boolean): Seg[] {
  // Fingers: from the knuckles to the tip (x0, y0, x1, y1, width), curled over the back of the weight
  // so its face still shows; the thumb last, along its side.
  const reach = grip ? -0.002 : 0.03, spread = grip ? 1 : 1.25;
  return [
    ...[-0.026, -0.009, 0.008, 0.024].map((fy, i): Seg => [-0.034, fy, reach - (i === 3 ? 0.01 : i === 0 ? 0.004 : 0), fy * spread, i === 3 ? 0.013 : 0.016]),
    [-0.078, -0.038, grip ? -0.018 : -0.03, grip ? -0.036 : -0.064, 0.018],
  ];
}
export function drawHand(g: CanvasRenderingContext2D, v: BoardView, x: number, y: number, grip: boolean): void {
  const s = v.s, at = (bx: number, by: number) => toScreen(v, x + bx, y + by);
  const segs = handSegs(grip), line = (q: Seg, w: number) => {
    const a = at(q[0], q[1]), b = at(q[2], q[3]);
    g.lineWidth = w; g.beginPath(); g.moveTo(a.X, a.Y); g.lineTo(b.X, b.Y); g.stroke();
  };
  const palm = (grow: number) => { const c = at(PALM.x, 0); g.beginPath(); g.ellipse(c.X, c.Y, PALM.rx * s + grow, PALM.ry * s + grow, 0, 0, Math.PI * 2); };
  g.lineCap = 'round';
  // The sleeve, then the hand's outline, then its skin over it (one silhouette), then the knuckle creases.
  g.strokeStyle = '#2b3038'; line(SLEEVE, SLEEVE[4] * s);
  const edge = Math.max(1.2, 0.004 * s);
  g.strokeStyle = g.fillStyle = '#6e4630';
  palm(edge); g.fill();
  line(WRIST, WRIST[4] * s + edge * 2);
  for (const q of segs) line(q, q[4] * s + edge * 2);
  g.strokeStyle = g.fillStyle = '#d9a27c';
  palm(0); g.fill();
  line(WRIST, WRIST[4] * s);
  for (const q of segs) line(q, q[4] * s);
  g.strokeStyle = 'rgba(110,70,48,0.55)'; g.lineWidth = Math.max(0.8, 0.0025 * s);
  for (const q of segs.slice(0, 4)) { const a = at(q[0] + 0.012, q[1] - 0.006), b = at(q[0] + 0.012, q[1] + 0.006); g.beginPath(); g.moveTo(a.X, a.Y); g.lineTo(b.X, b.Y); g.stroke(); }
  g.lineCap = 'butt';
}
