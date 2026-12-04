// RIPTIDE, the arcade's shooter (its look: client/arcade/shooter.ts). You're the harbour patrol's
// gunboat at the foot of the bay, the smugglers coming down at you in waves: skiffs weaving in
// strings, gunboats that stop and shoot back, helicopters crossing low, and every fourth wave their
// barge. Our own twists: a shot-down helicopter drops a crate (cash, or a second gun that stays
// until you're sunk), and you carry smoke that clears the water of their bullets. Three boats a coin.
import { type ArcadeGame, type PadIn, rand, STEP } from './types';

const W = 240, H = 320;
/** The gunboat: its speed (px/s), how far up the bay it can go, steps between shots, a shot's speed. */
const P_SPEED = 120, P_TOP = 210, P_BOTTOM = 300, FIRE_GAP = 9, SHOT_V = 330;
/** Their bullets' speed (px/s); smoke a coin; crate cash. */
const BULLET_V = 110, SMOKES = 3, CRATE_PTS = 250;
/** By kind (skiff, gunboat, helicopter, barge): half its size, its points. */
export const HALF: [number, number][] = [[5, 8], [8, 11], [10, 6], [36, 14]];
const PTS = [100, 300, 500, 3000];

export interface Foe { kind: 0 | 1 | 2 | 3; x: number; y: number; ox: number; vx: number; vy: number; hp: number; max: number; t: number; cool: number }
export interface Bullet { x: number; y: number; vx: number; vy: number }
export interface ShooterState {
  rng: number; t: number; wave: number; lives: number; score: number;
  x: number; y: number; guns: 1 | 2; smokes: number; cool: number;
  /** Steps of not being hit (after coming back, or under smoke); steps until the next boat. */
  safe: number; sunk: number;
  shots: Bullet[]; bullets: Bullet[]; foes: Foe[];
  crates: { x: number; y: number; gun: boolean }[];
  /** Explosions: where, and how far along. */
  booms: { x: number; y: number; t: number; big: boolean }[];
  /** Foes still to come this wave: the step each comes in at. */
  queue: { at: number; foe: Foe }[];
  /** Steps before the next wave; its banner shows meanwhile. */
  gap: number;
  bWas: boolean;
  over: boolean;
}

const foe = (kind: Foe['kind'], x: number, y: number, vx: number, vy: number, hp: number): Foe => ({ kind, x, y, ox: x, vx, vy, hp, max: hp, t: 0, cool: 60 });

/** Wave `n`'s foes, and when each comes in. */
function wave(s: ShooterState, n: number): { at: number; foe: Foe }[] {
  const q: { at: number; foe: Foe }[] = [], up = Math.floor((n - 1) / 4);
  switch (n % 4) {
    case 1: { // Two strings of skiffs weaving down.
      const each = 5 + Math.min(4, up), v = 55 + up * 6;
      for (let i = 0; i < each; i++) for (const side of [0, 1]) q.push({ at: i * 22 + side * 70, foe: foe(0, side ? 165 : 75, -12, 0, v, 1) });
      break;
    }
    case 2: { // A line of gunboats that stop and shoot back, skiffs between.
      const each = 3 + Math.min(3, up);
      for (let i = 0; i < each; i++) q.push({ at: i * 40, foe: foe(1, 30 + ((i + 0.5) * 180) / each, -14, rand(s) < 0.5 ? -30 : 30, 40, 3 + up) });
      for (let i = 0; i < 4; i++) q.push({ at: 60 + i * 50, foe: foe(0, 30 + rand(s) * 180, -12, 0, 70 + up * 6, 1) });
      break;
    }
    case 3: { // Helicopters crossing low, from either side in turn.
      const each = 4 + Math.min(4, up);
      for (let i = 0; i < each; i++) {
        const left = i % 2 === 0;
        q.push({ at: i * 45, foe: foe(2, left ? -14 : W + 14, 40 + rand(s) * 90, left ? 70 + up * 5 : -70 - up * 5, 0, 2 + Math.floor(up / 2)) });
      }
      break;
    }
    default: { // The barge, and skiffs round it.
      q.push({ at: 0, foe: foe(3, W / 2, -20, 35, 25, 40 + up * 15) });
      for (let i = 0; i < 6; i++) q.push({ at: 120 + i * 60, foe: foe(0, 20 + rand(s) * 200, -12, 0, 75 + up * 6, 1) });
    }
  }
  return q;
}

function aimAt(s: ShooterState, f: Foe, spread: number[]): void {
  const a = Math.atan2(s.y - f.y, s.x - f.x);
  for (const d of spread) s.bullets.push({ x: f.x, y: f.y + HALF[f.kind][1], vx: Math.cos(a + d) * BULLET_V, vy: Math.sin(a + d) * BULLET_V });
}

function moveFoe(s: ShooterState, f: Foe): void {
  f.t++;
  const level = Math.floor((s.wave - 1) / 4);
  if (f.kind === 0) {
    f.y += f.vy * STEP;
    f.x = f.ox + Math.sin(f.t * 0.05) * 30;
  } else if (f.kind === 1) {
    if (f.y < 60 + (f.ox % 40)) f.y += f.vy * STEP;
    else { f.x += f.vx * STEP; if (f.x < 16 || f.x > W - 16) f.vx = -f.vx; }
    if (--f.cool <= 0 && f.y > 20) { aimAt(s, f, [0]); f.cool = Math.max(45, 100 - level * 10) + Math.floor(rand(s) * 30); }
  } else if (f.kind === 2) {
    f.x += f.vx * STEP;
    f.y += Math.sin(f.t * 0.08) * 0.3;
    if (--f.cool <= 0 && f.x > 10 && f.x < W - 10) { s.bullets.push({ x: f.x, y: f.y + 6, vx: 0, vy: BULLET_V }); f.cool = 70 + Math.floor(rand(s) * 40); }
  } else {
    if (f.y < 56) f.y += f.vy * STEP;
    else { f.x += f.vx * STEP; if (f.x < 44 || f.x > W - 44) f.vx = -f.vx; }
    if (--f.cool <= 0 && f.y > 30) { aimAt(s, f, [-0.35, 0, 0.35]); f.cool = Math.max(40, 75 - level * 8); }
  }
}

const offScreen = (f: Foe) => f.y > H + 20 || (f.kind === 2 && (f.x < -20 || f.x > W + 20) && f.t > 30);
const touching = (f: Foe, x: number, y: number, r: number) => Math.abs(f.x - x) <= HALF[f.kind][0] + r && Math.abs(f.y - y) <= HALF[f.kind][1] + r;

function sink(s: ShooterState): void {
  s.booms.push({ x: s.x, y: s.y, t: 0, big: true });
  s.lives--; s.sunk = 90; s.guns = 1; s.bullets = [];
}

export const SHOOTER: ArcadeGame<ShooterState> = {
  id: 'shooter', name: 'RIPTIDE', genre: 'Shooter',
  colors: { main: '#29d3c4', accent: '#ff6b35' },
  howTo: ['STICK STEERS THE GUNBOAT', 'BUTTON A FIRES, B SMOKE', 'SINK THE SMUGGLERS'],
  w: W, h: H,
  maxPerSec: 500,
  seed: [['SAM', 60000], ['OLA', 50000], ['HUW', 41000], ['MEG', 33000], ['ROD', 26000], ['LIZ', 20000], ['NED', 15000], ['VAL', 10000], ['TED', 6500], ['ZOE', 3500]],

  start(seed) {
    const s: ShooterState = { rng: seed | 0, t: 0, wave: 0, lives: 3, score: 0, x: W / 2, y: 280, guns: 1, smokes: SMOKES, cool: 0, safe: 60, sunk: 0, shots: [], bullets: [], foes: [], crates: [], booms: [], queue: [], gap: 90, bWas: false, over: false };
    return s;
  },

  step(s, input) {
    if (s.over) return;
    s.t++;
    const bDown = input.b && !s.bWas;
    s.bWas = input.b;
    for (const b of s.booms) b.t++;
    s.booms = s.booms.filter((b) => b.t < 30);
    // The waves: the next when this one's all in and gone.
    if (s.gap > 0) {
      if (--s.gap === 0) {
        s.wave++;
        s.queue = wave(s, s.wave).sort((a, b) => a.at - b.at);
        for (const q of s.queue) q.at += s.t;
      }
    } else if (!s.queue.length && !s.foes.length) { s.score += 100 * s.wave; s.gap = 120; }
    while (s.queue.length && s.queue[0].at <= s.t) s.foes.push(s.queue.shift()!.foe);
    // The gunboat (or the wait for the next one).
    if (s.sunk > 0) {
      if (--s.sunk === 0) {
        if (s.lives <= 0) { s.over = true; return; }
        s.x = W / 2; s.y = 280; s.safe = 120; s.smokes = Math.max(s.smokes, 1);
      }
    } else {
      s.x = Math.max(10, Math.min(W - 10, s.x + input.x * P_SPEED * STEP));
      s.y = Math.max(P_TOP, Math.min(P_BOTTOM, s.y + input.y * P_SPEED * STEP));
      if (s.cool > 0) s.cool--;
      if (input.a && !s.cool) {
        for (const dx of s.guns === 2 ? [-5, 5] : [0]) s.shots.push({ x: s.x + dx, y: s.y - 10, vx: 0, vy: -SHOT_V });
        s.cool = FIRE_GAP;
      }
      if (bDown && s.smokes > 0) { s.smokes--; s.bullets = []; s.safe = Math.max(s.safe, 40); }
      if (s.safe > 0) s.safe--;
    }
    for (const b of s.shots) b.y += b.vy * STEP;
    for (const b of s.bullets) { b.x += b.vx * STEP; b.y += b.vy * STEP; }
    s.shots = s.shots.filter((b) => b.y > -6);
    s.bullets = s.bullets.filter((b) => b.y < H + 4 && b.y > -4 && b.x > -4 && b.x < W + 4);
    for (const f of s.foes) moveFoe(s, f);
    // Our shots on theirs.
    s.shots = s.shots.filter((b) => {
      const f = s.foes.find((f) => f.hp > 0 && touching(f, b.x, b.y, 1));
      if (!f) return true;
      if (--f.hp <= 0) {
        s.score += PTS[f.kind] + (f.kind === 3 ? 500 * Math.floor((s.wave - 1) / 4) : 0);
        s.booms.push({ x: f.x, y: f.y, t: 0, big: f.kind === 3 });
        if (f.kind === 2) s.crates.push({ x: f.x, y: f.y, gun: rand(s) < 0.3 });
        if (f.kind === 3) s.smokes++;
      }
      return false;
    });
    s.foes = s.foes.filter((f) => f.hp > 0 && !offScreen(f));
    // Crates drift down the bay; run over one to take it aboard.
    for (const c of s.crates) c.y += 40 * STEP;
    s.crates = s.crates.filter((c) => {
      if (s.sunk <= 0 && Math.abs(c.x - s.x) < 11 && Math.abs(c.y - s.y) < 12) {
        if (c.gun) s.guns = 2; else s.score += CRATE_PTS;
        return false;
      }
      return c.y < H + 8;
    });
    // Their bullets and their boats on ours.
    if (s.sunk <= 0 && s.safe <= 0) {
      if (s.bullets.some((b) => Math.abs(b.x - s.x) < 5 && Math.abs(b.y - s.y) < 7) || s.foes.some((f) => touching(f, s.x, s.y, 5))) sink(s);
    }
  },

  over: (s) => s.over,
  score: (s) => s.score,

  demo(s) {
    // Line up under the lowest smuggler (or a crate coming down), step out of the way of anything
    // close above, smoke when it gets thick.
    const crate = s.crates.find((c) => c.y > 120);
    const lowest = s.foes.filter((f) => f.y > 0 && f.x > 0 && f.x < W).sort((a, b) => b.y - a.y)[0];
    let tx = crate ? crate.x : lowest ? lowest.x : W / 2;
    const danger = [...s.bullets.map((b) => ({ x: b.x, y: b.y, r: 9 })), ...s.foes.map((f) => ({ x: f.x, y: f.y, r: HALF[f.kind][0] + 9 }))]
      .filter((d) => d.y > s.y - 70 && d.y < s.y + 12 && Math.abs(d.x - s.x) < d.r);
    if (danger.length) tx = s.x + (danger[0].x > s.x ? -30 : 30);
    if (tx < 14 && danger.length) tx = s.x + 30;
    if (tx > W - 14 && danger.length) tx = s.x - 30;
    const x = Math.max(-1, Math.min(1, (tx - s.x) / 8));
    const y = Math.max(-1, Math.min(1, (285 - s.y) / 8));
    const thick = s.bullets.filter((b) => Math.hypot(b.x - s.x, b.y - s.y) < 45).length >= 3;
    return { x, y, a: true, b: thick && !s.bWas } satisfies PadIn;
  },
};

export const SHOOTER_GEOM = { W, H } as const;
