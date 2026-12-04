// STREET HEAT's look (its rules: shared/arcade/chase.ts): the neighbourhood from above at night,
// rooftops with lit windows, dark streets with lane marks and dollar bills lying in them, the
// paint shop in the middle, the yellow getaway car and the patrol cars with their lights going.
import { CHASE_GEOM as K, type Car, type ChaseState, U } from '../../shared/arcade/chase';
import type { ArcadeLook } from './look';
import { scoreText, text } from './pixelFont';

const T = 16, TOP = 16;
const ROOFS = ['#1b2236', '#22283b', '#1e2a2e', '#2a2230'];
const RESPRAY_COLORS = ['#ff4d6d', '#7ae582', '#3ec9f0', '#c77dff'];

const px = (v: number) => Math.round((v / U) * T + T / 2);
const py = (v: number) => Math.round((v / U) * T + T / 2) + TOP;

/** A car from above, 10 x 12 (or 12 x 10 crossways): body, windscreen, wheels. */
function car(g: CanvasRenderingContext2D, e: Car, body: string, glass: string): void {
  const side = e.dx !== 0;
  const w = side ? 12 : 10, h = side ? 10 : 12, x = px(e.x) - w / 2, y = py(e.y) - h / 2;
  g.fillStyle = '#0a0a0a';
  if (side) { g.fillRect(x + 1, y, 3, 10); g.fillRect(x + 8, y, 3, 10); } else { g.fillRect(x, y + 1, 10, 3); g.fillRect(x, y + 8, 10, 3); }
  g.fillStyle = body;
  if (side) g.fillRect(x, y + 1, w, h - 2); else g.fillRect(x + 1, y, w - 2, h);
  // The windscreen faces the way it's going.
  g.fillStyle = glass;
  if (e.dx > 0) g.fillRect(x + 7, y + 2, 2, 6);
  else if (e.dx < 0) g.fillRect(x + 3, y + 2, 2, 6);
  else if (e.dy > 0) g.fillRect(x + 2, y + 7, 6, 2);
  else g.fillRect(x + 2, y + 3, 6, 2);
}

export const CHASE_LOOK: ArcadeLook<ChaseState> = {
  draw(g, s, hi) {
    g.fillStyle = '#04050a';
    g.fillRect(0, 0, K.W, K.H);
    // The blocks: rooftops, lit windows here and there (the same ones every time for a tile).
    for (let r = 0; r < K.ROWS; r++) for (let c = 0; c < K.COLS; c++) {
      const v = s.grid[r * K.COLS + c], x = c * T, y = r * T + TOP;
      if (v === 0) {
        const h = (c * 73856093) ^ (r * 19349663);
        g.fillStyle = ROOFS[(h >>> 3) & 3]; g.fillRect(x, y, T, T);
        g.fillStyle = '#0d111c'; g.fillRect(x, y + T - 2, T, 2);
        g.fillStyle = (h >>> 5) & 1 ? '#ffd98a' : '#2b3550';
        g.fillRect(x + 3, y + 4, 2, 2); g.fillRect(x + 9, y + 9, 2, 2);
        if ((h >>> 7) & 1) { g.fillStyle = '#ffd98a'; g.fillRect(x + 10, y + 3, 2, 2); }
      } else {
        g.fillStyle = '#10131d'; g.fillRect(x, y, T, T);
        // Lane marks along streets that run one way only.
        const ew = s.grid[r * K.COLS + c - 1] > 0 && s.grid[r * K.COLS + c + 1] > 0, ns = s.grid[(r - 1) * K.COLS + c] > 0 && s.grid[(r + 1) * K.COLS + c] > 0;
        g.fillStyle = '#3a3f52';
        if (ew && !ns) g.fillRect(x + 5, y + 7, 6, 1);
        else if (ns && !ew) g.fillRect(x + 7, y + 5, 1, 6);
        if (v === 2) { g.fillStyle = '#5fd35f'; g.fillRect(x + 6, y + 6, 4, 3); g.fillStyle = '#c8ffc8'; g.fillRect(x + 7, y + 7, 2, 1); }
      }
    }
    // The paint shop: a forecourt with its sign (dark while it's shut).
    const [sc, sr] = K.SHOP, sx = sc * T, sy = sr * T + TOP, shut = s.shopShut > 0;
    g.fillStyle = shut ? '#2a2030' : '#3a1f4a'; g.fillRect(sx, sy, T, T);
    g.fillStyle = shut ? '#5a4a66' : RESPRAY_COLORS[(s.t >> 3) & 3];
    g.fillRect(sx + 2, sy + 2, 12, 2); g.fillRect(sx + 2, sy + 12, 12, 2);
    // Oil slicks, cash bags.
    for (const o of s.oils) {
      if (o.life < 60 && (s.t >> 2) & 1) continue;
      g.fillStyle = '#2a2440'; g.fillRect(o.c * T + 3, o.r * T + TOP + 4, 10, 8);
      g.fillStyle = '#5a4f8a'; g.fillRect(o.c * T + 5, o.r * T + TOP + 6, 3, 2);
    }
    if (s.bag) {
      const x = s.bag.c * T + 4, y = s.bag.r * T + TOP + 3;
      g.fillStyle = '#c9a227'; g.fillRect(x + 2, y, 4, 2);
      g.fillStyle = '#e8c547'; g.fillRect(x, y + 2, 8, 8);
      text(g, '$', x + 1, y + 2, '#5a3d00');
    }
    // The patrol cars (spun-out ones turn round and round), then the getaway car.
    for (const cop of s.cops) {
      if (cop.in > 0) continue;
      const spin = cop.spin > 0 ? (cop.spin >> 3) & 3 : -1;
      const e = spin < 0 ? cop : { ...cop, dx: spin & 1 ? 1 : 0, dy: spin & 1 ? 0 : 1 };
      car(g, e, '#e8ecf5', '#1a2440');
      if (s.respray <= 0 && spin < 0) {
        const on = (s.t >> 3) & 1;
        g.fillStyle = on ? '#ff2a2a' : '#2a6bff'; g.fillRect(px(cop.x) - 3, py(cop.y) - 1, 3, 2);
        g.fillStyle = on ? '#2a6bff' : '#ff2a2a'; g.fillRect(px(cop.x), py(cop.y) - 1, 3, 2);
      }
    }
    if (!(s.banner === 'bust' && (s.t >> 3) & 1)) {
      const body = s.respray > 0 ? (s.respray < 90 && (s.t >> 2) & 1 ? '#ffcc1a' : RESPRAY_COLORS[(s.t >> 4) & 3]) : '#ffcc1a';
      car(g, s.car, body, '#2a3550');
    }
    // The score along the top; cars and oil left along the foot.
    text(g, `1UP ${scoreText(s.score)}`, 4, 4, '#ffffff');
    text(g, `HI ${scoreText(Math.max(hi, s.score))}`, K.W - 4, 4, '#ffcc1a', 1, 'right');
    for (let i = 0; i < s.lives - 1; i++) { g.fillStyle = '#ffcc1a'; g.fillRect(4 + i * 14, K.H - 10, 10, 7); }
    text(g, `OIL ${s.oilLeft}`, K.W - 4, K.H - 11, '#8f86c9', 1, 'right');
    text(g, `NIGHT ${s.level}`, K.W / 2, K.H - 11, '#5a6380', 1, 'center');
    if (s.banner === 'clear') text(g, `NIGHT ${s.level}`, K.W / 2, 150, '#ffcc1a', 2, 'center');
    else if (s.banner === 'bust') text(g, 'BUSTED', K.W / 2, 150, '#ff2a2a', 2, 'center');
  },
};
