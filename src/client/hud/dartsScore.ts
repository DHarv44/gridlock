// The darts scoreboard, chalked up on the left of the board (hud/dartsCanvas.ts draws the rest):
// the game and the round; every player with their score (whoever's throwing tagged in yellow, anyone
// out struck through); at cricket the marks grid instead, a column a player (/ X and a ringed X);
// before the game, who's stepped up.
import { CRICKET } from '../../shared/games/dartsCricket';
import type { BarMatchView, DartsView } from '../../shared/protocol';

const YELLOW = '#ffd34f', DIM = 'rgba(255,255,255,0.55)', CHALK = 'rgba(255,255,255,0.88)';

export function drawScores(g: CanvasRenderingContext2D, x: number, top: number, w: number, b: BarMatchView, v: DartsView | null): void {
  g.textBaseline = 'top'; g.textAlign = 'left';
  g.font = '700 13px system-ui, sans-serif'; g.fillStyle = CHALK;
  g.fillText(`${b.variant ?? 'Darts'}${b.practice ? ' · practice' : ''}`, x, top, w);
  let y = top + 20;
  if (v?.target) { g.font = '600 12px system-ui, sans-serif'; g.fillStyle = YELLOW; g.fillText(v.target, x, y, w); y += 18; }
  y += 4;
  if (!v) {
    g.font = '12px system-ui, sans-serif'; g.fillStyle = DIM; g.fillText(b.waiting ? 'At the board:' : '', x, y); y += 18;
    b.names.forEach((n, i) => { g.font = `${i === b.you ? 700 : 500} 14px system-ui, sans-serif`; g.fillStyle = i === b.you ? YELLOW : CHALK; g.fillText(n, x, y, w); y += 20; });
    return;
  }
  if (v.players[0]?.marks) { cricket(g, x, y, w, b, v); return; }
  const live = !b.waiting && !b.over;
  v.players.forEach((p, i) => {
    const up = live && b.turn === i, rowH = p.note ? 40 : 30;
    if (up) { g.fillStyle = 'rgba(255,211,79,0.16)'; g.fillRect(x - 4, y - 3, w + 8, rowH); g.fillStyle = YELLOW; g.fillRect(x - 4, y - 3, 3, rowH); }
    g.globalAlpha = p.out ? 0.45 : 1;
    g.font = `${up ? 700 : 500} 13px system-ui, sans-serif`; g.fillStyle = up ? YELLOW : CHALK;
    const name = `${b.names[i]}${i === b.you ? ' (you)' : ''}${b.wins[i] ? ` · ${b.wins[i]}` : ''}`;
    g.fillText(name, x + 2, y + 2, w - 64);
    g.textAlign = 'right'; g.font = '700 20px system-ui, sans-serif';
    g.fillText(p.score, x + w, y - 1, 70);
    g.textAlign = 'left';
    if (p.note) { g.font = '11px system-ui, sans-serif'; g.fillStyle = DIM; g.fillText(p.note, x + 2, y + 20, w); }
    if (p.out) { g.strokeStyle = CHALK; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + 10); g.lineTo(x + w, y + 10); g.stroke(); }
    g.globalAlpha = 1;
    y += rowH + 4;
  });
}

/** Cricket's board: the numbers down the middle of each column, a player a column. */
function cricket(g: CanvasRenderingContext2D, x: number, y: number, w: number, b: BarMatchView, v: DartsView): void {
  const n = v.players.length, label = 30, col = Math.min(44, (w - label) / n), live = !b.waiting && !b.over;
  g.textAlign = 'center';
  v.players.forEach((p, i) => {
    const cx = x + label + col * (i + 0.5), up = live && b.turn === i;
    if (up) { g.fillStyle = 'rgba(255,211,79,0.16)'; g.fillRect(cx - col / 2, y - 3, col, 20 + 22 * CRICKET.length + 26); }
    g.globalAlpha = p.out ? 0.45 : 1;
    g.font = `${up ? 700 : 500} 11px system-ui, sans-serif`; g.fillStyle = up ? YELLOW : i === b.you ? CHALK : DIM;
    g.fillText(b.names[i].slice(0, 5), cx, y, col - 2);
    p.marks!.forEach((k, r) => mark(g, cx, y + 20 + 22 * r + 9, Math.min(3, k), up ? YELLOW : CHALK));
    g.font = '700 14px system-ui, sans-serif'; g.fillStyle = up ? YELLOW : CHALK;
    g.fillText(p.score, cx, y + 20 + 22 * CRICKET.length + 4, col - 2);
    g.globalAlpha = 1;
  });
  g.textAlign = 'left'; g.font = '700 13px system-ui, sans-serif'; g.fillStyle = DIM;
  CRICKET.forEach((num, r) => g.fillText(num === 25 ? 'B' : String(num), x, y + 20 + 22 * r + 2));
  g.font = '11px system-ui, sans-serif'; g.fillText('pts', x, y + 20 + 22 * CRICKET.length + 6);
}

/** One mark a slash, two a cross, three a ringed cross (closed). */
function mark(g: CanvasRenderingContext2D, cx: number, cy: number, k: number, color: string): void {
  const r = 6;
  g.strokeStyle = color; g.lineWidth = 2;
  g.beginPath();
  if (k >= 1) { g.moveTo(cx - r, cy + r); g.lineTo(cx + r, cy - r); }
  if (k >= 2) { g.moveTo(cx - r, cy - r); g.lineTo(cx + r, cy + r); }
  g.stroke();
  if (k >= 3) { g.beginPath(); g.arc(cx, cy, r + 3, 0, Math.PI * 2); g.stroke(); }
}
