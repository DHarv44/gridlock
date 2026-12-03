// Drawing the shuffleboard table screen (hud/shuffleCanvas.ts runs it): the far end close up on top,
// where the scoring is, and the whole board along the foot, where you throw from (the end on the
// left). Board metres (games/shuffleboard.ts): x down the board, y across it.
import { FOUL, L, R, sideOf, THREE, TWO, W } from '../../shared/games/shuffleboard';

/** A view of the board: `s` pixels a metre, board x `x0` at screen `ox`, the middle line at `oy`. */
export interface BoardView { s: number; x0: number; x1: number; ox: number; oy: number }
export const toScreen = (v: BoardView, x: number, y: number) => ({ X: v.ox + (x - v.x0) * v.s, Y: v.oy + y * v.s });
export const toBoard = (v: BoardView, X: number, Y: number) => ({ x: v.x0 + (X - v.ox) / v.s, y: (Y - v.oy) / v.s });

const GUT = 0.1, PIT = 0.08;
export const SIDE_COLOR = ['#d8302a', '#2a62d8'];
export const SIDE_NAME = ['red', 'blue'];

/** The two views for a canvas this size (device pixels). */
export function layout(cw: number, ch: number, dpr: number): { inset: BoardView; full: BoardView } {
  const pad = 16 * dpr, top = 58 * dpr, foot = 40 * dpr;
  const fx0 = -0.12, fx1 = L + PIT + 0.06;
  const fs = (cw - 2 * pad - 40 * dpr) / (fx1 - fx0);
  const fullH = (W + 2 * GUT + 0.08) * fs;
  const ix0 = FOUL - 0.15, ix1 = L + PIT + 0.05;
  const is = Math.max(40, Math.min((cw - 2 * pad) / (ix1 - ix0), (ch - top - foot - fullH - 18 * dpr) / (W + 2 * GUT + 0.06)));
  return {
    inset: { s: is, x0: ix0, x1: ix1, ox: cw / 2 - ((ix1 - ix0) * is) / 2, oy: top + ((W + 2 * GUT + 0.06) / 2) * is },
    full: { s: fs, x0: fx0, x1: fx1, ox: pad, oy: ch - foot - fullH / 2 },
  };
}

/** The board in a view: the gutters and the pit, the maple, the lines and their numbers. */
export function drawBoard(g: CanvasRenderingContext2D, v: BoardView, labels: boolean): void {
  const a = toScreen(v, Math.max(v.x0, 0), -W / 2), b = toScreen(v, Math.min(v.x1, L), W / 2);
  const end = toScreen(v, Math.min(v.x1, L + PIT), 0).X;
  // The rails and gutters round it.
  g.fillStyle = '#3a2416';
  g.fillRect(a.X - (v.x0 < 0 ? 0.04 * v.s : 0), a.Y - (GUT + 0.035) * v.s, end - a.X + 0.04 * v.s + (v.x0 < 0 ? 0.04 * v.s : 0), (W + 2 * GUT + 0.07) * v.s);
  g.fillStyle = '#121214';
  g.fillRect(a.X, a.Y - GUT * v.s, end - a.X, (W + 2 * GUT) * v.s);
  // The waxed maple.
  const grad = g.createLinearGradient(0, a.Y, 0, b.Y);
  grad.addColorStop(0, '#c99a5e'); grad.addColorStop(0.5, '#ddb47a'); grad.addColorStop(1, '#c99a5e');
  g.fillStyle = grad;
  g.fillRect(a.X, a.Y, b.X - a.X, b.Y - a.Y);
  // The lines (and your own end's, faint).
  g.strokeStyle = 'rgba(20,30,60,0.85)'; g.lineWidth = Math.max(1, 0.006 * v.s);
  for (const x of [FOUL, TWO, THREE, L - FOUL]) {
    if (x < v.x0 || x > v.x1) continue;
    const p = toScreen(v, x, 0);
    g.globalAlpha = x === L - FOUL ? 0.35 : 1;
    g.beginPath(); g.moveTo(p.X, a.Y); g.lineTo(p.X, b.Y); g.stroke();
  }
  g.globalAlpha = 1;
  if (!labels) return;
  g.fillStyle = 'rgba(20,30,60,0.55)'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${Math.round(0.11 * v.s)}px system-ui, sans-serif`;
  for (const [x, n] of [[(FOUL + TWO) / 2, '1'], [(TWO + THREE) / 2, '2'], [(THREE + L) / 2, '3']] as [number, string][]) {
    const p = toScreen(v, x, 0);
    g.fillText(n, p.X, p.Y);
  }
}

/** A weight: steel, its cap the side's colour. */
export function drawWeight(g: CanvasRenderingContext2D, v: BoardView, n: number, x: number, y: number, alpha = 1): void {
  const p = toScreen(v, x, y), r = R * v.s;
  g.globalAlpha = alpha;
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(p.X + r * 0.25, p.Y + r * 0.3, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#b8bcc2'; g.beginPath(); g.arc(p.X, p.Y, r, 0, Math.PI * 2); g.fill();
  g.fillStyle = SIDE_COLOR[sideOf(n)]; g.beginPath(); g.arc(p.X, p.Y, r * 0.78, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(p.X - r * 0.25, p.Y - r * 0.25, r * 0.3, 0, Math.PI * 2); g.fill();
  g.globalAlpha = 1;
}

/** A path down the board (the guide). */
export function drawPath(g: CanvasRenderingContext2D, v: BoardView, pts: { x: number; y: number }[], color: string, dash = false): void {
  if (pts.length < 2) return;
  g.strokeStyle = color; g.lineWidth = Math.max(1.2, 0.006 * v.s);
  g.setLineDash(dash ? [6, 5] : []);
  g.beginPath();
  pts.forEach((q, i) => { const p = toScreen(v, q.x, q.y); if (i) g.lineTo(p.X, p.Y); else g.moveTo(p.X, p.Y); });
  g.stroke();
  g.setLineDash([]);
}
