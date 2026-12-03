// Pool: a bar-box table's physics (a 7 ft table), shared so the server decides a shot and every
// client replays the very same one from the balls it started with (games/poolRules.ts says what the
// shot meant; server systems/barGames.ts runs the match). Metres, the table's middle at (0, 0), x along
// its length (the head string at -L/4, the foot spot at +L/4), y across. Arithmetic and Math.sqrt
// only in the simulation, so the replay matches the server to the bit.

/** The playing surface (between the cushions' noses), a ball's radius. */
export const L = 1.98, W = 0.99, R = 0.028575;
export const HEAD_X = -L / 4, FOOT_X = L / 4;
/** The six pockets: where a ball's centre is gone once it's this near. */
export const POCKETS: { x: number; y: number; r: number }[] = [
  { x: -L / 2, y: -W / 2, r: 0.07 }, { x: 0, y: -W / 2 - 0.012, r: 0.058 }, { x: L / 2, y: -W / 2, r: 0.07 },
  { x: -L / 2, y: W / 2, r: 0.07 }, { x: 0, y: W / 2 + 0.012, r: 0.058 }, { x: L / 2, y: W / 2, r: 0.07 },
];
/** Gaps in the cushions at the pockets: past this near a corner along a rail, or this near the middle
 *  of a long rail, there's no cushion (the ball runs on into the pocket). */
const CORNER_MOUTH = 0.085, SIDE_MOUTH = 0.058;

/** A ball: its number (0 the cue ball, 8 the eight), where it is, and whether it's still on the table. */
export interface Ball { n: number; x: number; y: number; on: boolean }
/** What a shot did, in order. */
export interface ShotEvents {
  /** The first ball the cue ball touched (-1: none). */
  first: number;
  /** The balls that dropped, in the order they went (the cue ball as 0). */
  potted: number[];
  /** Any ball reached a cushion after the cue ball first touched one. */
  railAfter: boolean;
  /** How long it took (s), for the replay. */
  time: number;
}

/** A shot as struck: the cue ball's velocity (m/s) and its spin (-1 draw .. 1 follow). */
export interface Strike { vx: number; vy: number; spin: number }

/** The fastest shot (a break), the slowest worth playing (m/s). */
export const MAX_SPEED = 6.5, MIN_SPEED = 0.25;
/** Cloth: rolling balls slow by this much (m/s²), plus a little with speed. */
const ROLL = 0.32, DRAG = 0.08;
const CUSHION = 0.78, CUSHION_ALONG = 0.94, BALLS = 0.94;

/** The velocity for a cue held at `angle` (radians, from +x toward +y) struck at `power` (0..1). The
 *  server works it out once; replays take the numbers it sent. */
export function strike(angle: number, power: number, spin: number): Strike {
  const v = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * Math.max(0, Math.min(1, power)) ** 1.6;
  return { vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, spin: Math.max(-1, Math.min(1, spin)) };
}

/** What a replay hears: a ball on a ball, on a cushion, into a pocket; how hard (m/s) and when (s). */
export type Knock = (kind: 'ball' | 'rail' | 'pocket', speed: number, t: number) => void;

/** Plays a shot out from `balls` (left as they end up). `frame` (if given) sees the balls every 1/30 s;
 *  `knock` (if given) hears each contact (it only listens: the shot plays out the same). */
export function simulate(balls: Ball[], s: Strike, frame?: (t: number) => void, knock?: Knock): ShotEvents {
  const n = balls.length;
  const vx = new Array<number>(n).fill(0), vy = new Array<number>(n).fill(0);
  const cue = balls.findIndex((b) => b.n === 0);
  const ev: ShotEvents = { first: -1, potted: [], railAfter: false, time: 0 };
  if (cue < 0 || !balls[cue].on) return ev;
  vx[cue] = s.vx; vy[cue] = s.vy;
  let t = 0, nextFrame = 0, cueTouched = false;
  for (let steps = 0; steps < 400000; steps++) {
    let fastest = 0;
    for (let i = 0; i < n; i++) if (balls[i].on) fastest = Math.max(fastest, Math.abs(vx[i]) + Math.abs(vy[i]));
    if (fastest < 1e-4 || t > 20) break;
    // Small enough steps that no ball moves more than a few millimetres.
    const dt = Math.min(0.004, Math.max(0.0002, 0.003 / fastest));
    for (let i = 0; i < n; i++) {
      const b = balls[i];
      if (!b.on) continue;
      const sp = Math.sqrt(vx[i] * vx[i] + vy[i] * vy[i]);
      if (sp > 0) {
        const slow = Math.max(0, sp - (ROLL + DRAG * sp) * dt) / sp;
        vx[i] *= slow; vy[i] *= slow;
        if (sp * slow < 0.004) { vx[i] = 0; vy[i] = 0; }
      }
      b.x += vx[i] * dt; b.y += vy[i] * dt;
      // Into a pocket?
      for (const p of POCKETS) {
        const dx = b.x - p.x, dy = b.y - p.y;
        if (dx * dx + dy * dy < p.r * p.r) { knock?.('pocket', sp, t); b.on = false; vx[i] = vy[i] = 0; ev.potted.push(b.n); break; }
      }
      if (!b.on) continue;
      // Off the bed (through a mouth and past the pocket): gone too.
      if (Math.abs(b.x) > L / 2 + 0.05 || Math.abs(b.y) > W / 2 + 0.05) { b.on = false; vx[i] = vy[i] = 0; ev.potted.push(b.n); continue; }
      // Cushions, but not across a pocket's mouth.
      const ax = Math.abs(b.x), ay = Math.abs(b.y);
      const longMouth = ax > L / 2 - CORNER_MOUTH || ax < SIDE_MOUTH, shortMouth = ay > W / 2 - CORNER_MOUTH;
      if (ay > W / 2 - R && !longMouth && vy[i] * b.y > 0) {
        knock?.('rail', Math.abs(vy[i]), t);
        b.y = Math.sign(b.y) * (W / 2 - R); vy[i] = -vy[i] * CUSHION; vx[i] *= CUSHION_ALONG;
        if (cueTouched) ev.railAfter = true;
      }
      if (ax > L / 2 - R && !shortMouth && vx[i] * b.x > 0) {
        knock?.('rail', Math.abs(vx[i]), t);
        b.x = Math.sign(b.x) * (L / 2 - R); vx[i] = -vx[i] * CUSHION; vy[i] *= CUSHION_ALONG;
        if (cueTouched) ev.railAfter = true;
      }
    }
    // Ball on ball.
    for (let i = 0; i < n; i++) {
      const a = balls[i];
      if (!a.on) continue;
      for (let j = i + 1; j < n; j++) {
        const b = balls[j];
        if (!b.on) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        const rel = (vx[i] - vx[j]) * nx + (vy[i] - vy[j]) * ny;
        // Push apart, then trade the speed along the line between them (if they're closing).
        const push = (2 * R - d) / 2;
        a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        if (rel <= 0) continue;
        knock?.('ball', rel, t);
        const k = rel * (1 + BALLS) / 2;
        vx[i] -= k * nx; vy[i] -= k * ny; vx[j] += k * nx; vy[j] += k * ny;
        const hitter = a.n === 0 ? i : b.n === 0 ? j : -1;
        if (hitter >= 0 && !cueTouched) {
          cueTouched = true;
          ev.first = (hitter === i ? b : a).n;
          // Follow or draw: the cue ball keeps (or reverses) some of its speed along the line of the hit.
          const sgn = hitter === i ? 1 : -1, keep = 0.12 + 0.5 * s.spin;
          vx[hitter] += sgn * nx * rel * keep; vy[hitter] += sgn * ny * rel * keep;
        }
      }
    }
    t += dt;
    if (frame && t >= nextFrame) { frame(t); nextFrame += 1 / 30; }
  }
  ev.time = t;
  frame?.(t);
  return ev;
}

/** A fresh rack: the cue ball behind the head string, fifteen balls in a triangle on the foot spot
 *  with the 8 in the middle and a solid and a stripe in the back corners. `rand` shuffles the rest. */
export function rack(rand: () => number): Ball[] {
  const rest = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  // Back corners: one of each kind.
  const solid = rest.findIndex((b) => b < 8), stripe = rest.findIndex((b) => b > 8);
  const corners = [rest[solid], rest[stripe]];
  const others = rest.filter((_, i) => i !== solid && i !== stripe);
  const balls: Ball[] = [{ n: 0, x: HEAD_X, y: 0, on: true }];
  const row = R * Math.sqrt(3) + 0.0004;
  for (let r = 0; r < 5; r++) {
    for (let k = 0; k <= r; k++) {
      const x = FOOT_X + r * row, y = (k - r / 2) * (2 * R + 0.0004);
      const n = r === 2 && k === 1 ? 8 : r === 4 && k === 0 ? corners[0] : r === 4 && k === 4 ? corners[1] : others.pop()!;
      balls.push({ n, x, y, on: true });
    }
  }
  return balls;
}

/** Can the cue ball go here (ball in hand): on the bed, clear of the others; `kitchen`, behind the
 *  head string (the break). */
export function placeable(balls: Ball[], x: number, y: number, kitchen: boolean): boolean {
  if (Math.abs(x) > L / 2 - R || Math.abs(y) > W / 2 - R || (kitchen && x > HEAD_X)) return false;
  return balls.every((b) => b.n === 0 || !b.on || (b.x - x) ** 2 + (b.y - y) ** 2 >= (2 * R + 0.002) ** 2);
}

export const isSolid = (n: number) => n >= 1 && n <= 7;
export const isStripe = (n: number) => n >= 9 && n <= 15;
