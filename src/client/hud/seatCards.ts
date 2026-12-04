// The players at a bar game, a card each along the top of the table screen (pool, darts and
// shuffleboard draw them: hud/poolHud.ts, dartsCanvas.ts, shuffleCanvas.ts), CSS pixels: their
// avatar, name, rating (their level at this game), games won and score; whoever's up marked, yours
// outlined. However many are playing, the cards share the width. A player's avatar is their
// character; a regular's is made from their name (the same face every time).
import { CHARACTER_LOOKS, type CharLook, DEFAULT_LOOK, LOOK_KEYS } from '../../shared/packs';
import type { BarMatchView } from '../../shared/protocol';
import { drawFigure } from '../lobby/figure';

const UP = '#ffd34f', FONT = 'system-ui, sans-serif';

/** A look made from a name: the same name, the same face. */
function lookOf(name: string): CharLook {
  let h = 2166136261;
  for (const ch of name) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const rnd = () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
  const out = { ...DEFAULT_LOOK };
  const rare = new Set(['beard', 'hat', 'eyewear', 'chain', 'watch']);
  for (const k of LOOK_KEYS) {
    const n = CHARACTER_LOOKS[k]?.length ?? 0;
    if (!n) continue;
    const r = rnd();
    out[k] = rare.has(k) ? (r < 0.3 ? 1 + Math.floor(rnd() * (n - 1)) : 0) : Math.floor(r * n);
  }
  return out;
}

/** Head and shoulders, square, `px` device pixels a side (made once a look). */
const busts = new Map<string, HTMLCanvasElement>();
function bust(look: CharLook, px: number): HTMLCanvasElement {
  const key = `${px}:${JSON.stringify(look)}`;
  let c = busts.get(key);
  if (c) return c;
  // The whole figure, then its top: the head and shoulders.
  // (Drawn big, so the face stays sharp; then cut round the head wherever it is: heights differ.)
  const full = document.createElement('canvas');
  full.width = px * 4; full.height = px * 8;
  drawFigure(full, look);
  const { top, mid, size } = headBox(full);
  c = document.createElement('canvas');
  c.width = c.height = px;
  c.getContext('2d')!.drawImage(full, mid - size / 2, top - size * 0.08, size, size, 0, 0, px, px);
  if (busts.size > 64) busts.clear();
  busts.set(key, c);
  return c;
}

/** Where the head is in a full-length figure: its top row, the middle across it, and the square
 *  that takes in the head and shoulders (a third of the figure's height). */
function headBox(c: HTMLCanvasElement): { top: number; mid: number; size: number } {
  const w = c.width, h = c.height, d = c.getContext('2d')!.getImageData(0, 0, w, h).data;
  const solid = (x: number, y: number) => d[(y * w + x) * 4 + 3] > 40;
  let top = 0, bottom = h - 1;
  find: for (; top < h; top++) for (let x = 0; x < w; x++) if (solid(x, top)) break find;
  find2: for (; bottom > top; bottom--) for (let x = 0; x < w; x++) if (solid(x, bottom)) break find2;
  const size = Math.max(8, (bottom - top) * 0.34);
  // The head's middle: across the rows just under its top.
  let sum = 0, n = 0;
  for (let y = top; y < Math.min(h, top + size * 0.25); y += 2) for (let x = 0; x < w; x++) if (solid(x, y)) { sum += x; n++; }
  return { top, mid: n ? sum / n : w / 2, size };
}

/** What a card says on its right: the score (or nothing), and anything drawn under the name. */
export interface SeatScore { score?: string; colour?: string; extra?: (g: CanvasRenderingContext2D, x: number, y: number) => void }

/** The cards in a row, `y` down from the top, centered on `cx`, as wide as `w` allows; `h` tall.
 *  `apart`: two cards out at the row's ends (the middle's for something else). */
export function drawSeatCards(g: CanvasRenderingContext2D, cx: number, y: number, w: number, h: number, b: BarMatchView, scores: SeatScore[], apart = false): void {
  const n = b.names.length;
  if (!n) return;
  const gap = 10, cw = Math.min(apart ? 250 : 260, apart ? w * 0.3 : (w - gap * (n - 1)) / n), x0 = cx - (cw * n + gap * (n - 1)) / 2;
  const live = !b.waiting && !b.over, dpr = window.devicePixelRatio || 1;
  b.names.forEach((name, i) => {
    const x = apart ? (i ? cx + w / 2 - cw : cx - w / 2) : x0 + i * (cw + gap), up = live && b.turn === i, seat = b.seats?.[i], s = scores[i] ?? {};
    // The card.
    g.fillStyle = 'rgba(10,12,15,0.82)'; g.beginPath(); g.roundRect(x, y, cw, h, 6); g.fill();
    if (i === b.you) { g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 1; g.stroke(); }
    if (up) { g.fillStyle = UP; g.fillRect(x, y + 6, 3, h - 12); }
    // The avatar.
    const a = h - 10, ax = x + 8, ay = y + 5;
    g.fillStyle = '#1b1e23'; g.beginPath(); g.roundRect(ax, ay, a, a, 4); g.fill();
    if (seat || !b.waiting || i === 0) {
      g.save(); g.beginPath(); g.roundRect(ax, ay, a, a, 4); g.clip();
      g.drawImage(bust(seat?.look ?? lookOf(name), Math.round(a * dpr)), ax, ay, a, a);
      g.restore();
    }
    // Who, and their rating and games won.
    const tx = ax + a + 9, score = s.score ?? '';
    g.font = `800 ${Math.round(h * 0.42)}px ${FONT}`;
    const sw = score ? g.measureText(score).width + 12 : 0, room = x + cw - tx - sw - 6;
    g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `600 ${Math.round(h * 0.25)}px ${FONT}`; g.fillStyle = up ? UP : 'rgba(255,255,255,0.92)';
    g.fillText(fit(g, `${name}${i === b.you ? ' (you)' : ''}`, room), tx, y + h * 0.32);
    const wins = b.wins[i] ? ` · ${b.wins[i]} won` : '';
    g.font = `600 ${Math.round(h * 0.19)}px ${FONT}`; g.fillStyle = 'rgba(236,240,245,0.5)';
    const sub = seat ? `Lv ${seat.rating}${wins}` : wins.slice(3);
    g.fillText(fit(g, sub, room), tx, y + h * 0.66);
    s.extra?.(g, tx + (sub ? g.measureText(sub).width + 10 : 0), y + h * 0.66);
    // The score.
    if (score) {
      g.textAlign = 'right'; g.font = `800 ${Math.round(h * 0.42)}px ${FONT}`; g.fillStyle = s.colour ?? (up ? UP : '#fff');
      g.fillText(score, x + cw - 12, y + h / 2 + 1);
    }
  });
}

function fit(g: CanvasRenderingContext2D, s: string, w: number): string {
  if (w <= 0) return '';
  if (g.measureText(s).width <= w) return s;
  while (s.length > 1 && g.measureText(`${s}…`).width > w) s = s.slice(0, -1);
  return `${s}…`;
}
