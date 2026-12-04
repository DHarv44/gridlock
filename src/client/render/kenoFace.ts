// The lit monitor of a bar's keno screen (art/bar.py `keno`, role "keno_screen"): the eighty numbers
// in two blocks of forty, the draw lighting up ball by ball as it comes out, the game number and the
// last ball big. Redrawn as each ball comes out and when the server draws (game/kenoState.ts).
import * as THREE from 'three';
import { ballsOut, BALL_MS, kenoOf, type KenoState, onKeno } from '../game/kenoState';

const W = 512, H = 288;
const faces = new Map<number, { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; shown: number }>();
let ticking = 0;

/** The monitor texture for a keno screen (by its table spot id). */
export function kenoTexture(table: number): THREE.CanvasTexture {
  const had = faces.get(table);
  if (had) return had.tex;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  faces.set(table, { cv, tex, shown: -1 });
  redraw(table);
  if (!ticking) {
    onKeno((t) => redraw(t));
    // The balls come out over a few seconds: keep each face up to date while they do.
    ticking = window.setInterval(() => { for (const t of faces.keys()) redraw(t); }, BALL_MS / 2);
  }
  return tex;
}

function redraw(table: number): void {
  const f = faces.get(table), s = kenoOf(table);
  if (!f) return;
  const out = s ? ballsOut(s) : 0, key = s ? s.game * 100 + out : -1;
  if (key === f.shown) return;
  f.shown = key;
  draw(f.cv, s, out);
  f.tex.needsUpdate = true;
}

function draw(cv: HTMLCanvasElement, s: KenoState | null, out: number): void {
  const g = cv.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0d2f78'); bg.addColorStop(1, '#061640');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.textBaseline = 'middle'; g.textAlign = 'center';
  // The header: the name, the game.
  g.fillStyle = '#ffd23f'; g.font = '900 30px sans-serif'; g.textAlign = 'left';
  g.fillText('KENO', 14, 24);
  g.fillStyle = 'rgba(255,255,255,0.75)'; g.font = 'bold 16px sans-serif'; g.textAlign = 'right';
  g.fillText(s ? `GAME ${s.game}` : 'GAME —', 360, 24);
  // The board: two blocks of forty.
  const drawn = new Set(s ? s.drawn.slice(0, out) : []), last = s && out ? s.drawn[out - 1] : 0;
  const cw = 34, ch = 25, x0 = 14, y0 = 50;
  g.textAlign = 'center'; g.font = 'bold 15px sans-serif';
  for (let n = 1; n <= 80; n++) {
    const i = n - 1, col = i % 10, row = Math.floor(i / 10), x = x0 + col * cw, y = y0 + row * ch + (row >= 4 ? 10 : 0);
    const lit = drawn.has(n);
    g.fillStyle = lit ? (n === last ? '#ffffff' : '#ffd23f') : 'rgba(255,255,255,0.08)';
    g.fillRect(x + 1, y + 1, cw - 3, ch - 3);
    g.fillStyle = lit ? '#1a1300' : 'rgba(255,255,255,0.7)';
    g.fillText(String(n), x + cw / 2 - 0.5, y + ch / 2);
  }
  // The last ball, big; how many are out.
  const bx = 433, by = 120;
  if (last) {
    const ball = g.createRadialGradient(bx - 14, by - 16, 4, bx, by, 52);
    ball.addColorStop(0, '#ffffff'); ball.addColorStop(0.35, '#ffe680'); ball.addColorStop(1, '#d99a00');
    g.fillStyle = ball; g.beginPath(); g.arc(bx, by, 50, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1a1300'; g.font = '900 44px sans-serif'; g.fillText(String(last), bx, by + 2);
  }
  g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = 'bold 16px sans-serif';
  g.fillText(s ? `${out} OF ${s.drawn.length}` : 'NEXT GAME SOON', bx, 200);
}
