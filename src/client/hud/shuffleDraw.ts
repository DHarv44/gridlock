// Drawing the shuffleboard table screen (hud/shuffleCanvas.ts runs it): the far end close up on top,
// where the scoring is, and the whole board along the foot, where you throw from (the end on the
// left). Board metres (games/shuffleboard.ts): x down the board, y across it.
import { FOUL, HAND_X, L, R, sideOf, THREE, TWO, W } from '../../shared/games/shuffleboard';

/** A view of the board: `s` pixels a metre, board x `x0` at screen `ox`, the middle line at `oy`. */
export interface BoardView { s: number; x0: number; x1: number; ox: number; oy: number }
export const toScreen = (v: BoardView, x: number, y: number) => ({ X: v.ox + (x - v.x0) * v.s, Y: v.oy + y * v.s });
export const toBoard = (v: BoardView, X: number, Y: number) => ({ x: v.x0 + (X - v.ox) / v.s, y: (Y - v.oy) / v.s });

const GUT = 0.1, PIT = 0.08;
/** The width of the maple strips the board's glued up from. */
const STRIP = W / 9;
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
  // The maple strips it's glued up from: their seams run the length of the board (what you aim along).
  g.strokeStyle = 'rgba(95,60,28,0.22)'; g.lineWidth = 1;
  for (let k = 1; k < W / STRIP; k++) {
    const y = toScreen(v, 0, -W / 2 + k * STRIP).Y;
    g.beginPath(); g.moveTo(a.X, y); g.lineTo(b.X, y); g.stroke();
  }
  logo(g, v);
  // The scoring lines, and the same at your end (faint: the board's played from both ends).
  g.strokeStyle = 'rgba(20,30,60,0.85)'; g.lineWidth = Math.max(1, 0.006 * v.s);
  for (const x of [FOUL, TWO, THREE, L - FOUL, L - TWO, L - THREE]) {
    if (x < v.x0 || x > v.x1) continue;
    const p = toScreen(v, x, 0);
    g.globalAlpha = x < L / 2 ? 0.3 : 1;
    g.beginPath(); g.moveTo(p.X, a.Y); g.lineTo(p.X, b.Y); g.stroke();
  }
  // The release line: dashed, so it's not taken for one of them.
  if (HAND_X >= v.x0 && HAND_X <= v.x1) {
    const p = toScreen(v, HAND_X, 0);
    g.globalAlpha = 0.5; g.setLineDash([5, 4]);
    g.beginPath(); g.moveTo(p.X, a.Y); g.lineTo(p.X, b.Y); g.stroke();
    g.setLineDash([]);
  }
  g.globalAlpha = 1;
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const zones: [number, string, number][] = labels
    ? [[(FOUL + TWO) / 2, '1', 0.55], [(TWO + THREE) / 2, '2', 0.55], [(THREE + L) / 2, '3', 0.55]]
    : [[L - (FOUL + TWO) / 2, '1', 0.2], [L - (TWO + THREE) / 2, '2', 0.2], [L - (THREE + L) / 2, '3', 0.2]];
  g.font = `700 ${Math.round((labels ? 0.11 : 0.07) * v.s)}px system-ui, sans-serif`;
  for (const [x, n, alpha] of zones) {
    if (x < v.x0 || x > v.x1) continue;
    const p = toScreen(v, x, 0);
    g.fillStyle = `rgba(20,30,60,${alpha})`;
    g.fillText(n, p.X, p.Y);
  }
}

/** The maker's mark in the middle of the board, under the wax. */
function logo(g: CanvasRenderingContext2D, v: BoardView): void {
  const p = toScreen(v, L / 2, 0);
  if (L / 2 < v.x0 || L / 2 > v.x1 || v.s <= 0) return;
  const rx = 0.17 * v.s, ry = 0.075 * v.s;
  g.strokeStyle = 'rgba(70,40,18,0.35)'; g.lineWidth = Math.max(1, 0.004 * v.s);
  g.beginPath(); g.ellipse(p.X, p.Y, rx, ry, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.ellipse(p.X, p.Y, rx * 0.9, ry * 0.8, 0, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(70,40,18,0.4)'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${Math.max(6, Math.round(0.026 * v.s))}px Georgia, serif`;
  g.fillText('BAYHAVEN', p.X, p.Y - ry * 0.25);
  g.font = `${Math.max(5, Math.round(0.018 * v.s))}px Georgia, serif`;
  g.fillText('TABLE CO.', p.X, p.Y + ry * 0.35);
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
