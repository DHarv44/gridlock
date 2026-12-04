// Pool: a bar-box table's physics (a 7 ft table), shared so the server decides a shot and every
// client replays the very same one from the balls it started with (games/poolRules.ts says what the
// shot meant; server systems/barGames.ts runs the match). Meters, the table's middle at (0, 0), x along
// its length (the head string at -L/4, the foot spot at +L/4), y across (down the screen). Arithmetic
// and Math.sqrt only in the simulation, so the replay matches the server to the bit.

/** The playing surface (between the cushions' noses), a ball's radius. */
export const L = 1.98, W = 0.99, R = 0.028575;
export const HEAD_X = -L / 4, FOOT_X = L / 4;
/** The six pockets: where a ball's center is gone once it's this near. */
export const POCKETS: { x: number; y: number; r: number }[] = [
  { x: -L / 2, y: -W / 2, r: 0.07 }, { x: 0, y: -W / 2 - 0.012, r: 0.058 }, { x: L / 2, y: -W / 2, r: 0.07 },
  { x: -L / 2, y: W / 2, r: 0.07 }, { x: 0, y: W / 2 + 0.012, r: 0.058 }, { x: L / 2, y: W / 2, r: 0.07 },
];
/** Gaps in the cushions at the pockets: past this near a corner along a rail, or this near the middle
 *  of a long rail, there's no cushion (the ball runs on into the pocket). */
export const CORNER_MOUTH = 0.085, SIDE_MOUTH = 0.058;

/** A ball: its number (0 the cue ball, 8 the eight), where it is, and whether it's still on the table. */
export interface Ball { n: number; x: number; y: number; on: boolean }
/** What a shot did, in order. */
export interface ShotEvents {
  /** The first ball the cue ball touched (-1: none). */
  first: number;
  /** The balls that dropped, in the order they went (the cue ball as 0); the pocket each went into
   *  (POCKETS index). A ball never leaves the table any other way. */
  potted: number[];
  pockets: number[];
  /** Any ball reached a cushion after the cue ball first touched one. */
  railAfter: boolean;
  /** The object balls that touched a cushion (each once): a legal break drives four there. */
  railed: number[];
  /** How far up the table (x) the cue ball got before it touched a ball: from the kitchen it has to
   *  cross the head string first. */
  cueReach: number;
  /** How long it took (s), for the replay. */
  time: number;
}

/** A shot as struck: the cue ball's velocity (m/s), where the tip met it: `spin` up and down (-1 draw ..
 *  1 follow), `side` across (-1 left english .. 1 right). */
export interface Strike { vx: number; vy: number; spin: number; side: number }

/** The fastest shot (a break), the slowest worth playing (m/s). */
export const MAX_SPEED = 6.5, MIN_SPEED = 0.25;
/** Cloth: rolling balls slow by this much (m/s²), plus a little with speed. */
const ROLL = 0.32, DRAG = 0.08;
const CUSHION = 0.78, CUSHION_ALONG = 0.94, BALLS = 0.94;
/** Top and bottom: sliding on the cloth wears draw and stun into a natural roll (per meter, slower when
 *  it's hit hard); at the hit the cue ball keeps this much of its speed along the line per unit of it. */
const NATURAL = 0.45, KEEP = 0.6;
/** English: how much spin a full side hit puts on (as m/s at the rim, per m/s of the shot), how fast the
 *  cloth wears it (per second), how much of it a cushion turns into speed along the rail. */
const SIDE = 0.55, SIDE_FADE = 0.35, RAIL_SIDE = 0.5;

/** The velocity for a cue held at `angle` (radians, from +x toward +y) struck at `power` (0..1), the tip
 *  `spin` up / down and `side` across (kept within the ball's face). The server works it out once;
 *  replays take the numbers it sent. */
export function strike(angle: number, power: number, spin: number, side = 0): Strike {
  const v = MIN_SPEED + (MAX_SPEED - MIN_SPEED) * Math.max(0, Math.min(1, power)) ** 1.6;
  const off = Math.hypot(spin, side), k = off > 1 ? 1 / off : 1;
  return { vx: Math.cos(angle) * v, vy: Math.sin(angle) * v, spin: spin * k, side: side * k };
}

/** What a replay hears: a ball on a ball, on a cushion, into a pocket; how hard (m/s) and when (s);
 *  `at`: the balls in it, [number, x, y] (the guide traces their paths from these). */
export type Knock = (kind: 'ball' | 'rail' | 'pocket', speed: number, t: number, at: [number, number, number][]) => void;

/** Plays a shot out from `balls` (left as they end up). `frame` (if given) sees the balls every 1/30 s;
 *  `knock` (if given) hears each contact (it only listens: the shot plays out the same); `maxT`, stop
 *  after this long (the guide's look ahead). */
export function simulate(balls: Ball[], s: Strike, frame?: (t: number) => void, knock?: Knock, maxT = 20): ShotEvents {
  const n = balls.length;
  const vx = new Array<number>(n).fill(0), vy = new Array<number>(n).fill(0);
  const cue = balls.findIndex((b) => b.n === 0);
  const ev: ShotEvents = { first: -1, potted: [], pockets: [], railAfter: false, railed: [], cueReach: -L, time: 0 };
  if (cue < 0 || !balls[cue].on) return ev;
  vx[cue] = s.vx; vy[cue] = s.vy;
  ev.cueReach = balls[cue].x;
  // The cue ball's top / bottom (until it hits a ball) and its english.
  let top = s.spin, sw = (s.side ?? 0) * SIDE * Math.sqrt(s.vx * s.vx + s.vy * s.vy);
  let t = 0, nextFrame = 0, cueTouched = false;
  const gone = (i: number, pocket: number) => { balls[i].on = false; vx[i] = vy[i] = 0; ev.potted.push(balls[i].n); ev.pockets.push(pocket); };
  const railed = (i: number) => { if (cueTouched) ev.railAfter = true; if (balls[i].n && !ev.railed.includes(balls[i].n)) ev.railed.push(balls[i].n); };
  for (let steps = 0; steps < 400000; steps++) {
    let fastest = 0;
    for (let i = 0; i < n; i++) if (balls[i].on) fastest = Math.max(fastest, Math.abs(vx[i]) + Math.abs(vy[i]));
    if (fastest < 1e-4 || t > maxT) break;
    // Small enough steps that no ball moves more than a few millimeters.
    const dt = Math.min(0.004, Math.max(0.0002, 0.003 / fastest));
    sw *= 1 - SIDE_FADE * dt;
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
      if (i === cue && !cueTouched) {
        top += (NATURAL - top) * Math.min(1, (sp * dt * 1.1) / (0.4 + sp));
        if (b.x > ev.cueReach) ev.cueReach = b.x;
      }
      // Into a pocket: near enough its middle, or through its mouth past the line of the cushions (the
      // only way past it: the gap in the cushion is the pocket). Nothing leaves the table any other way.
      let into = -1;
      for (let k = 0; k < POCKETS.length; k++) {
        const p = POCKETS[k], dx = b.x - p.x, dy = b.y - p.y;
        if (dx * dx + dy * dy < p.r * p.r) { into = k; break; }
      }
      if (into < 0 && (Math.abs(b.x) > L / 2 || Math.abs(b.y) > W / 2)) into = nearestPocket(b.x, b.y);
      if (into >= 0) { const p = POCKETS[into]; knock?.('pocket', sp, t, [[b.n, p.x, p.y]]); gone(i, into); continue; }
      // Cushions, but not across a pocket's mouth. English on the cue ball grips the cushion and comes
      // off as speed along it (right english: to the shooter's right), never more than the hit allows.
      // The bounce is from where it met the cushion, not wherever this step left it.
      const ax = Math.abs(b.x), ay = Math.abs(b.y);
      const longMouth = ax > L / 2 - CORNER_MOUTH || ax < SIDE_MOUTH, shortMouth = ay > W / 2 - CORNER_MOUTH;
      if (ay > W / 2 - R && !longMouth && vy[i] * b.y > 0) {
        const hit = Math.abs(vy[i]), sg = Math.sign(b.y), back = since(ay - (W / 2 - R), hit, dt);
        b.x -= vx[i] * back; b.y = sg * (W / 2 - R);
        knock?.('rail', hit, t, [[b.n, b.x, b.y]]); vy[i] = -vy[i] * CUSHION; vx[i] *= CUSHION_ALONG;
        if (i === cue) { vx[i] -= sg * grip(sw, hit); sw *= 0.5; }
        b.x += vx[i] * back; b.y += vy[i] * back;
        railed(i);
      }
      if (ax > L / 2 - R && !shortMouth && vx[i] * b.x > 0) {
        const hit = Math.abs(vx[i]), sg = Math.sign(b.x), back = since(ax - (L / 2 - R), hit, dt);
        b.y -= vy[i] * back; b.x = sg * (L / 2 - R);
        knock?.('rail', hit, t, [[b.n, b.x, b.y]]); vx[i] = -vx[i] * CUSHION; vy[i] *= CUSHION_ALONG;
        if (i === cue) { vy[i] += sg * grip(sw, hit); sw *= 0.5; }
        b.x += vx[i] * back; b.y += vy[i] * back;
        railed(i);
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
        let d = Math.sqrt(d2), nx = dx / d, ny = dy / d;
        let rel = (vx[i] - vx[j]) * nx + (vy[i] - vy[j]) * ny;
        // Closing, and they met during this step: back to the moment they touched, so the line of the
        // hit (where the object ball goes) is the true one, not wherever the step left them.
        const back = rel > 0 ? touched(dx, dy, vx[j] - vx[i], vy[j] - vy[i], dt) : 0;
        if (back > 0) {
          a.x -= vx[i] * back; a.y -= vy[i] * back; b.x -= vx[j] * back; b.y -= vy[j] * back;
          const ex = b.x - a.x, ey = b.y - a.y;
          d = Math.sqrt(ex * ex + ey * ey); nx = ex / d; ny = ey / d;
          rel = (vx[i] - vx[j]) * nx + (vy[i] - vy[j]) * ny;
        } else {
          // Already overlapping (settled against each other): push apart.
          const push = (2 * R - d) / 2;
          a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        }
        if (rel <= 0) continue;
        knock?.('ball', rel, t, [[a.n, a.x, a.y], [b.n, b.x, b.y]]);
        const k = rel * (1 + BALLS) / 2;
        vx[i] -= k * nx; vy[i] -= k * ny; vx[j] += k * nx; vy[j] += k * ny;
        const hitter = a.n === 0 ? i : b.n === 0 ? j : -1;
        if (hitter >= 0 && !cueTouched) {
          cueTouched = true;
          ev.first = (hitter === i ? b : a).n;
          // Follow or draw: the cue ball keeps (or reverses) some of its speed along the line of the hit.
          const sgn = hitter === i ? 1 : -1, keep = KEEP * top;
          vx[hitter] += sgn * nx * rel * keep; vy[hitter] += sgn * ny * rel * keep;
          sw *= 0.85;
        }
        // The rest of the step, on their new courses.
        if (back > 0) { a.x += vx[i] * back; a.y += vy[i] * back; b.x += vx[j] * back; b.y += vy[j] * back; }
      }
    }
    t += dt;
    if (frame && t >= nextFrame) { frame(t); nextFrame += 1 / 30; }
  }
  ev.time = t;
  frame?.(t);
  return ev;
}

/** How long ago (s) two balls `dx, dy` apart (b from a), closing at `wx, wy` (b's velocity less a's),
 *  were just touching: 0 if that wasn't during the last step `dt` (they were overlapping already). */
function touched(dx: number, dy: number, wx: number, wy: number, dt: number): number {
  const ww = wx * wx + wy * wy, dw = dx * wx + dy * wy, disc = dw * dw - ww * (dx * dx + dy * dy - 4 * R * R);
  if (ww <= 0 || disc < 0) return 0;
  const s = (dw + Math.sqrt(disc)) / ww;
  return s > 0 && s <= dt * 1.001 ? s : 0;
}

/** How long ago (s) a ball `over` past a cushion's line, going into it at `speed`, met it (no more
 *  than the step). */
const since = (over: number, speed: number, dt: number): number => (speed > 0 ? Math.min(dt, over / speed) : 0);

/** The pocket nearest a point (a ball through a mouth drops into it). */
function nearestPocket(x: number, y: number): number {
  let best = 0, bd = Infinity;
  for (let k = 0; k < POCKETS.length; k++) {
    const dx = x - POCKETS[k].x, dy = y - POCKETS[k].y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = k; }
  }
  return best;
}

/** The speed along a cushion the english gives (signed), no more than the hit into it allows. */
function grip(sw: number, hit: number): number {
  const g = sw * RAIL_SIDE, cap = hit * 0.9;
  return g > cap ? cap : g < -cap ? -cap : g;
}

/** A fresh eight-ball rack: the cue ball behind the head string, fifteen balls in a triangle on the foot
 *  spot with the 8 in the middle and a solid and a stripe in the back corners. `rand` shuffles the rest. */
export function rack(rand: () => number): Ball[] {
  const rest = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  // Back corners: one of each kind.
  const solid = rest.findIndex((b) => b < 8), stripe = rest.findIndex((b) => b > 8);
  const corners = [rest[solid], rest[stripe]];
  const others = rest.filter((_, i) => i !== solid && i !== stripe);
  const balls: Ball[] = [{ n: 0, x: HEAD_X, y: 0, on: true }];
  for (let r = 0; r < 5; r++) {
    for (let k = 0; k <= r; k++) {
      const n = r === 2 && k === 1 ? 8 : r === 4 && k === 0 ? corners[0] : r === 4 && k === 4 ? corners[1] : others.pop()!;
      balls.push({ n, ...rackSpot(r, k), on: true });
    }
  }
  return balls;
}

/** Where row `r` (0 at the foot spot), place `k` across, of a racked triangle sits. */
export function rackSpot(r: number, k: number): { x: number; y: number } {
  return { x: FOOT_X + r * (R * Math.sqrt(3) + 0.0004), y: (k - r / 2) * (2 * R + 0.0004) };
}

/** Can the cue ball go here (ball in hand): on the bed, clear of the others; `kitchen`, behind the
 *  head string (the break). */
export function placeable(balls: Ball[], x: number, y: number, kitchen: boolean): boolean {
  if (Math.abs(x) > L / 2 - R || Math.abs(y) > W / 2 - R || (kitchen && x > HEAD_X)) return false;
  return balls.every((b) => b.n === 0 || !b.on || (b.x - x) ** 2 + (b.y - y) ** 2 >= (2 * R + 0.002) ** 2);
}

export const isSolid = (n: number) => n >= 1 && n <= 7;
export const isStripe = (n: number) => n >= 9 && n <= 15;
