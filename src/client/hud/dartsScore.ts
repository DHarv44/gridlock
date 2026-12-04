// The darts scoreboard, chalked on the left-hand chalkboard by the board (hud/dartsChalk.ts writes
// it there): the game and the round; every player with their score (whoever's throwing in yellow
// chalk, anyone out struck through); at cricket the marks grid instead, a column a player (/ X and a
// ringed X); before the game, who's stepped up. `face`: the lettering.
import { CRICKET } from '../../shared/games/dartsCricket';
import type { BarMatchView, DartsView } from '../../shared/protocol';

const YELLOW = '#f6d86a', DIM = 'rgba(255,255,255,0.55)', CHALK = 'rgba(255,255,255,0.9)';
let F = 'system-ui, sans-serif';

export function drawScores(g: CanvasRenderingContext2D, x: number, top: number, w: number, b: BarMatchView, v: DartsView | null, face = F): void {
  F = face;
  g.textBaseline = 'top'; g.textAlign = 'left';
  // The game (and its rules), and the match's legs and sets on a line of their own.
  const [game, match] = (b.variant ?? 'Darts').split(' · ');
  g.font = `700 13px ${F}`; g.fillStyle = CHALK;
  g.fillText(`${game}${b.practice ? ' · practice' : ''}`, x, top, w);
  let y = top + 20;
  if (match) { g.font = `600 12px ${F}`; g.fillStyle = DIM; g.fillText(match, x, y - 2, w); y += 16; }
  if (v?.target) { g.font = `600 12px ${F}`; g.fillStyle = YELLOW; g.fillText(v.target, x, y, w); y += 18; }
  y += 4;
  if (!v) {
    g.font = `12px ${F}`; g.fillStyle = DIM; g.fillText(b.waiting ? 'At the board:' : '', x, y); y += 18;
    b.names.forEach((n, i) => { g.font = `${i === b.you ? 700 : 500} 14px ${F}`; g.fillStyle = i === b.you ? YELLOW : CHALK; g.fillText(n, x, y, w); y += 20; });
    return;
  }
  const mt = v.match;
  if (v.players[0]?.marks) {
    // Cricket's grid fills the board: the match on a line over it.
    if (mt) { g.font = `600 12px ${F}`; g.fillStyle = CHALK; g.fillText(`${mt.sets ? `Sets ${mt.sets.join('–')} · ` : ''}Legs ${mt.legs.join('–')}`, x, y, w); y += 20; }
    cricket(g, x, y, w, b, v);
    return;
  }
  const live = !b.waiting && !b.over;
  if (mt) {
    // Who's won what so far: a column a player, sets over legs.
    const col = Math.min(48, (w - 40) / v.players.length);
    g.font = `600 11px ${F}`; g.fillStyle = DIM; g.textAlign = 'center';
    if (mt.sets) g.fillText('Sets', x + 14, y + 18);
    g.fillText('Legs', x + 14, y + (mt.sets ? 34 : 18));
    v.players.forEach((_, i) => {
      const cx = x + 40 + col * (i + 0.5);
      g.font = `600 11px ${F}`; g.fillStyle = i === b.you ? YELLOW : DIM; g.fillText(b.names[i].slice(0, 5), cx, y, col - 2);
      g.font = `700 14px ${F}`; g.fillStyle = CHALK;
      if (mt.sets) g.fillText(String(mt.sets[i] ?? 0), cx, y + 16);
      g.fillText(String(mt.legs[i] ?? 0), cx, y + (mt.sets ? 32 : 16));
    });
    g.textAlign = 'left';
    y += mt.sets ? 58 : 42;
  }
  v.players.forEach((p, i) => {
    const up = live && b.turn === i, rowH = p.note ? 40 : 30;
    if (up) { g.fillStyle = YELLOW; g.fillRect(x - 6, y + 2, 2, rowH - 10); }
    g.globalAlpha = p.out ? 0.45 : 1;
    g.font = `${up ? 700 : 500} 13px ${F}`; g.fillStyle = up ? YELLOW : CHALK;
    g.fillText(b.names[i], x + 2, y + 2, w - 64);
    g.textAlign = 'right'; g.font = `700 20px ${F}`;
    g.fillText(p.score, x + w, y - 1, 70);
    g.textAlign = 'left';
    if (p.note) { g.font = `11px ${F}`; g.fillStyle = DIM; g.fillText(p.note, x + 2, y + 20, w); }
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
    if (up) { g.fillStyle = YELLOW; g.fillRect(cx - col / 2 + 3, y + 15, col - 6, 2); }
    g.globalAlpha = p.out ? 0.45 : 1;
    g.font = `${up ? 700 : 500} 11px ${F}`; g.fillStyle = up ? YELLOW : i === b.you ? CHALK : DIM;
    g.fillText(b.names[i].slice(0, 5), cx, y, col - 2);
    p.marks!.forEach((k, r) => mark(g, cx, y + 20 + 22 * r + 9, Math.min(3, k), up ? YELLOW : CHALK));
    g.font = `700 14px ${F}`; g.fillStyle = up ? YELLOW : CHALK;
    g.fillText(p.score, cx, y + 20 + 22 * CRICKET.length + 4, col - 2);
    g.globalAlpha = 1;
  });
  g.textAlign = 'left'; g.font = `700 13px ${F}`; g.fillStyle = DIM;
  CRICKET.forEach((num, r) => g.fillText(num === 25 ? 'B' : String(num), x, y + 20 + 22 * r + 2));
  g.font = `11px ${F}`; g.fillText('pts', x, y + 20 + 22 * CRICKET.length + 6);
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
