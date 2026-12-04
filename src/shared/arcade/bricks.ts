// BRICKYARD, the arcade's brick-breaker (its look: client/arcade/bricks.ts). A paddle along the
// foot, a ball, a wall of bricks to knock down. Our own twist: some bricks are safes, three hits to
// crack, and a cracked safe drops a bag of cash: catch it on the paddle for a fat bonus. Grey bricks
// take two hits. Clear the wall for a bonus and the next one, the ball a little quicker each time.
// Three balls a coin.
import { type ArcadeGame, type PadIn, rand, STEP } from './types';

const W = 240, H = 320;
/** The paddle: its width, height, how high its top is, its speed (px/s). */
const PW = 34, PH = 6, PY = 298, PSPEED = 230;
/** The ball's radius; its speed (px/s) on the first wall, what each wall adds, its top speed. */
const BR = 3, V0 = 150, V_LEVEL = 14, V_MAX = 270;
/** The wall: columns, rows, a brick's size, where it starts. */
const COLS = 10, ROWS = 7, BW = 22, BH = 9, BX = 5, BY = 46;
/** Cash bag: how fast it falls, what catching it pays; a safe's, a grey brick's points. */
const BAG_V = 70, BAG_PAY = 500, SAFE_PTS = 150, HARD_PTS = 30;

export interface Brick { x: number; y: number; hp: number; kind: 0 | 1 | 2; row: number }
export interface BricksState {
  rng: number; t: number; level: number; lives: number; score: number;
  px: number;
  ball: { x: number; y: number; vx: number; vy: number; stuck: boolean };
  bricks: Brick[];
  bags: { x: number; y: number }[];
  /** Steps until the next ball (after one's lost), or the next wall's banner. */
  wait: number;
  over: boolean;
  /** Steps since the ball was last stuck to the paddle (the demo waits a moment before launching). */
  held: number;
}

/** Wall patterns, one a level (then round again, harder): which cells have a brick, and of what. */
const PATTERNS: ((c: number, r: number) => 0 | 1 | 2 | 3)[] = [
  (c, r) => (r === 0 && (c === 2 || c === 7) ? 3 : 1),
  (c, r) => (Math.abs(c - 4.5) <= r + 0.5 ? (r === 6 ? 2 : r === 0 ? 3 : 1) : 0),
  (c, r) => ((c + r) % 2 ? (r % 3 === 0 ? 2 : 1) : r === 3 && c % 3 === 0 ? 3 : 0),
  (c, r) => (c === 0 || c === 9 || r === 0 ? 2 : (c === 4 || c === 5) && r === 3 ? 3 : r % 2 ? 1 : 0),
];

function wall(level: number): Brick[] {
  const p = PATTERNS[(level - 1) % PATTERNS.length], hard = level > PATTERNS.length;
  const out: Brick[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const k = p(c, r);
    if (!k) continue;
    // 1 a plain brick, 2 a grey one, 3 a safe; past the first round, the top rows are all grey.
    const kind: 0 | 1 | 2 = k === 3 ? 2 : k === 2 || (hard && r < 2) ? 1 : 0;
    out.push({ x: BX + c * (BW + 1), y: BY + r * (BH + 1), hp: kind === 2 ? 3 : kind === 1 ? 2 : 1, kind, row: r });
  }
  return out;
}

const speed = (s: BricksState) => Math.min(V_MAX, V0 + (s.level - 1) * V_LEVEL);

function stick(s: BricksState): void {
  s.ball = { x: s.px, y: PY - BR - 0.5, vx: 0, vy: 0, stuck: true };
  s.held = 0;
}

function hitBrick(s: BricksState, b: Brick): void {
  b.hp--;
  if (b.hp > 0) return;
  s.score += b.kind === 2 ? SAFE_PTS : b.kind === 1 ? HARD_PTS : (ROWS - b.row) * 10;
  if (b.kind === 2) s.bags.push({ x: b.x + BW / 2, y: b.y + BH });
}

/** Moves the ball a short way and bounces it off whatever it meets. */
function move(s: BricksState, dx: number, dy: number): void {
  const b = s.ball, ox = b.x, oy = b.y;
  b.x += dx; b.y += dy;
  if (b.x < BR) { b.x = BR; b.vx = Math.abs(b.vx); }
  if (b.x > W - BR) { b.x = W - BR; b.vx = -Math.abs(b.vx); }
  if (b.y < 14 + BR) { b.y = 14 + BR; b.vy = Math.abs(b.vy); }
  // The paddle: where it's struck sets the angle it goes off at (up to 60 degrees either way).
  if (b.vy > 0 && b.y + BR >= PY && oy + BR <= PY + 1 && Math.abs(b.x - s.px) <= PW / 2 + BR) {
    const off = Math.max(-1, Math.min(1, (b.x - s.px) / (PW / 2)));
    const v = speed(s), a = off * (Math.PI / 3);
    b.vx = v * Math.sin(a); b.vy = -v * Math.cos(a);
    b.y = PY - BR;
  }
  for (const k of s.bricks) {
    if (k.hp <= 0) continue;
    if (b.x + BR <= k.x || b.x - BR >= k.x + BW || b.y + BR <= k.y || b.y - BR >= k.y + BH) continue;
    // Came in from the side or from above / below?
    const side = ox + BR <= k.x || ox - BR >= k.x + BW;
    if (side) { b.vx = -b.vx; b.x = ox; } else { b.vy = -b.vy; b.y = oy; }
    hitBrick(s, k);
    break;
  }
}

export const BRICKS: ArcadeGame<BricksState> = {
  id: 'bricks', name: 'BRICKYARD', genre: 'Brick-breaker',
  colors: { main: '#ff5a3c', accent: '#ffd23f' },
  howTo: ['STICK MOVES THE PADDLE', 'BUTTON SERVES THE BALL', 'CRACK A SAFE, CATCH THE CASH'],
  w: W, h: H,
  maxPerSec: 300,
  seed: [['JIM', 42000], ['RAE', 36500], ['BOZ', 31000], ['KIT', 26000], ['ACE', 21500], ['DEB', 17000], ['LOU', 13000], ['MAX', 9500], ['ZED', 6500], ['TAM', 4000]],

  start(seed) {
    const s: BricksState = { rng: seed | 0, t: 0, level: 1, lives: 3, score: 0, px: W / 2, ball: { x: 0, y: 0, vx: 0, vy: 0, stuck: true }, bricks: wall(1), bags: [], wait: 0, over: false, held: 0 };
    stick(s);
    return s;
  },

  step(s, input) {
    if (s.over) return;
    s.t++;
    s.px = Math.max(PW / 2, Math.min(W - PW / 2, s.px + input.x * PSPEED * STEP));
    if (s.wait > 0) { s.wait--; if (!s.wait) stick(s); return; }
    const b = s.ball;
    if (b.stuck) {
      b.x = s.px; s.held++;
      if (input.a) {
        const v = speed(s), a = (rand(s) - 0.5) * 0.6;
        b.vx = v * Math.sin(a); b.vy = -v * Math.cos(a); b.stuck = false;
      }
    } else {
      // In short hops, so a quick ball can't pass through a brick.
      const dx = b.vx * STEP, dy = b.vy * STEP, n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2));
      for (let i = 0; i < n; i++) move(s, dx / n, dy / n);
      if (b.y - BR > H) {
        s.lives--;
        s.bags = [];
        if (s.lives <= 0) { s.over = true; return; }
        s.wait = 60;
      }
    }
    // Cash bags fall; the paddle catches them.
    for (const g of s.bags) g.y += BAG_V * STEP;
    s.bags = s.bags.filter((g) => {
      if (g.y >= PY - 4 && g.y <= PY + PH && Math.abs(g.x - s.px) <= PW / 2 + 4) { s.score += BAG_PAY; return false; }
      return g.y < H;
    });
    // A clear wall: its bonus, then the next.
    if (!s.bricks.some((k) => k.hp > 0)) {
      s.score += 1000 * s.level;
      s.level++;
      s.bricks = wall(s.level);
      s.bags = [];
      s.wait = 90;
      s.ball.stuck = true; s.ball.vx = s.ball.vy = 0; s.ball.y = -50;
    }
  },

  over: (s) => s.over,
  score: (s) => s.score,

  demo(s) {
    const b = s.ball;
    const bag = s.bags.find((g) => g.y > PY - 80);
    // Follow the ball on its way down (a little off-centre, to send it at an angle), else a falling bag.
    const target = !b.stuck && b.vy > 0 ? b.x + ((s.t >> 6) % 3 - 1) * 8 : bag ? bag.x : b.x;
    const x = Math.max(-1, Math.min(1, (target - s.px) / 10));
    return { x, y: 0, a: b.stuck && s.held > 45, b: false } satisfies PadIn;
  },
};

export const BRICKS_GEOM = { W, H, PW, PH, PY, BR, BW, BH } as const;
