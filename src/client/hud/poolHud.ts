// What's drawn round the pool table (hud/poolCanvas.ts draws the table and balls): the layout, the cue
// ball's face on the right where you set where the tip meets it (english left and right, follow and
// draw up and down, as far off centre as your knack lets you), your level under it, the names along
// the top with each side's balls still to pot (nine-ball: the balls left, the next one first), the
// pocket called for the 8, and how far the cue's drawn back.
import { type Knack, poolSpin, SKILL_MAX, skillXpFor } from '../../shared/games/barSkill';
import { L, W } from '../../shared/games/pool';
import { HOLES } from './poolTable3d';
import type { BarMatchView, PoolView } from '../../shared/protocol';
import { drawSeatCards } from './seatCards';

export const COLOURS = ['#f4f1e8', '#e8b812', '#1f4fb5', '#c8261f', '#5b2a86', '#e46a12', '#1d7a3a', '#7a1f1f', '#151515'];
export const colourOf = (n: number) => COLOURS[n > 8 ? n - 8 : n];

/** The canvas: metres to device pixels for the table (scale, middle), and the spin ball's place. */
export interface Layout { s: number; ox: number; oy: number; dpr: number; ball: { x: number; y: number; r: number } }
export function layout(c: HTMLCanvasElement): Layout {
  const dpr = window.devicePixelRatio || 1, cw = c.clientWidth * dpr, ch = c.clientHeight * dpr;
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  const strip = 104 * dpr, top = 60 * dpr;
  const s = Math.min((cw - strip) / (L + 0.42), (ch - top) / (W + 0.42));
  const oy = top / 2 + ch / 2;
  return { s, ox: (cw - strip) / 2, oy, dpr, ball: { x: cw - strip / 2, y: oy - 14 * dpr, r: 36 * dpr } };
}

/** Where on the cue ball's face a point (device pixels) is: null off it. */
export function spinAt(l: Layout, px: number, py: number, k: Knack | undefined): { spin: number; side: number } | null {
  let side = (px - l.ball.x) / l.ball.r, spin = -(py - l.ball.y) / l.ball.r;
  if (Math.hypot(side, spin) > 1.25) return null;
  const most = k ? poolSpin(k) : 0.45, off = Math.hypot(side, spin);
  if (off > most) { side *= most / off; spin *= most / off; }
  return { spin: Math.round(spin * 100) / 100, side: Math.round(side * 100) / 100 };
}

/** The cue ball's face: how far off centre you can go, and where the tip's set. */
export function drawSpin(g: CanvasRenderingContext2D, l: Layout, spin: number, side: number, k: Knack | undefined): void {
  const { x, y, r } = l.ball, d = l.dpr;
  g.setTransform(1, 0, 0, 1, 0, 0);
  const shade = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  shade.addColorStop(0, '#ffffff'); shade.addColorStop(1, '#cfcabc');
  g.fillStyle = shade; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = d;
  g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.moveTo(x, y - r); g.lineTo(x, y + r); g.stroke();
  g.setLineDash([3 * d, 3 * d]); g.beginPath(); g.arc(x, y, r * (k ? poolSpin(k) : 0.45), 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
  g.fillStyle = '#d0262a'; g.beginPath(); g.arc(x + side * r, y - spin * r, 4.5 * d, 0, Math.PI * 2); g.fill();
  // Your level, how far into it, the cue you're playing with.
  if (!k) return;
  const lv = k.level, into = k.xp - skillXpFor(lv), need = skillXpFor(lv + 1) - skillXpFor(lv);
  g.font = `600 ${12 * d}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = 'rgba(255,255,255,0.85)';
  g.fillText(`Pool ${lv}${k.levels ? ` +${k.levels}` : ''}`, x, y + r + 10 * d);
  const bw = r * 1.6, by = y + r + 27 * d;
  g.fillStyle = 'rgba(255,255,255,0.15)'; g.fillRect(x - bw / 2, by, bw, 3 * d);
  g.fillStyle = '#ffd34f'; g.fillRect(x - bw / 2, by, lv >= SKILL_MAX ? bw : bw * Math.max(0, Math.min(1, into / need)), 3 * d);
  if (k.gear) { g.font = `${10 * d}px system-ui, sans-serif`; g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillText(k.gear, x, by + 8 * d); }
}

/** The pocket called for the 8 (table metres: drawn with the table's transform). */
export function drawCall(g: CanvasRenderingContext2D, pocket: number): void {
  // Round the drop as it's drawn (poolTable3d.ts).
  const p = HOLES[pocket];
  if (!p) return;
  g.strokeStyle = '#ffd34f'; g.lineWidth = 0.008;
  g.beginPath(); g.arc(p.x, p.y, p.r + 0.016, 0, Math.PI * 2); g.stroke();
}

/** The players' cards in the top corners (whose shot, each side's balls to pot), what just happened between them. */
export function drawTop(g: CanvasRenderingContext2D, w: number, b: BarMatchView, v: PoolView | null, said: string, ball: (x: number, y: number, n: number, r: number) => void): void {
  g.setTransform(window.devicePixelRatio || 1, 0, 0, window.devicePixelRatio || 1, 0, 0);
  const groups = v?.groups ?? [null, null], on = new Set(v?.balls.map((q) => q[0]) ?? []);
  // A card a player in the corners (seatCards.ts): their balls still to pot (the 8, once they're
  // down), nine-ball's fouls in a row.
  drawSeatCards(g, w / 2, 6, w - 24, 46, b, [0, 1].map((i) => {
    const g8 = groups[i], fouls = v?.kind === '9ball' && v.fouls[i] ? `${v.fouls[i]} foul${v.fouls[i] > 1 ? 's' : ''}` : '';
    const mine = g8 ? (g8 === 'solids' ? [1, 2, 3, 4, 5, 6, 7] : [9, 10, 11, 12, 13, 14, 15]).filter((n) => on.has(n)) : [];
    return { extra: (gg: CanvasRenderingContext2D, x: number, y: number) => {
      if (g8) (mine.length ? mine : [8]).forEach((n, k) => ball(x + 6 + k * 14, y, n, 6));
      if (fouls) { gg.font = '700 11px system-ui, sans-serif'; gg.fillStyle = '#ff8a70'; gg.textAlign = 'left'; gg.fillText(fouls.toUpperCase(), x, y); }
    } };
  }), true);
  g.textBaseline = 'top';
  if (v?.kind === '9ball') [...on].filter((n) => n).sort((a, c) => a - c).forEach((n, k, all) => ball(w / 2 + (k - (all.length - 1) / 2) * 17, 33, n, k ? 6.5 : 8));
  g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = '13px system-ui, sans-serif';
  g.fillText(said, w / 2, 7, w * 0.36);
}

/** How far back the cue's drawn: how hard it'll go, under the table. */
export function drawPull(g: CanvasRenderingContext2D, w: number, h: number, drawn: number): void {
  if (drawn <= 0) return;
  const bw = 220, bx = (w - bw) / 2, by = h - 14;
  g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(bx - 2, by - 2, bw + 4, 10);
  g.fillStyle = drawn > 0.85 ? '#ff7a4f' : '#ffd34f'; g.fillRect(bx, by, bw * drawn, 6);
  g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fillText(`${Math.round(drawn * 100)}%`, bx - 8, by + 3);
}
