// The guide on the pool table (hud/poolCanvas.ts draws the rest): the shot you've set up played out on
// a copy of the table with the very physics the server will use (games/pool.ts: your aim, power, draw
// or follow, english), so what it shows is what happens. How much it shows is your knack
// (games/barSkill.ts poolGuide): always the cue ball's line to the first ball it meets and the ghost
// ball there; then, further with each level, both balls' paths after the hit, off the cushions.
import { type Knack, poolGuide } from '../../shared/games/barSkill';
import { type Ball, POCKETS, R, simulate, strike } from '../../shared/games/pool';

type Pt = [number, number];
export interface Trace {
  /** The cue ball to where it first meets a ball (or its first cushion, meeting none). */
  first: Pt[];
  /** The ball it meets (-1 none), the ghost ball there, and each ball's path on from the hit. */
  hit: number; ghost: Pt | null;
  cueAfter: Pt[]; objAfter: Pt[];
  /** Where those paths turn off a cushion; where a ball drops. */
  bounces: Pt[]; drops: Pt[];
}

let lastKey = '', last: Trace | null = null;

/** The shot traced, cut to what your knack reads (kept until something changes). */
export function trace(balls: [number, number, number][], aim: number, power: number, spin: number, side: number, k: Knack | undefined): Trace | null {
  // The shot exactly as it will be sent (poolInput.ts strokeTick), so the guide is the server's shot.
  aim = Math.round(aim * 10000) / 10000; power = Math.round(power * 1000) / 1000;
  spin = Math.round(spin * 100) / 100; side = Math.round(side * 100) / 100;
  const key = `${balls.map((b) => b.join(',')).join(';')}|${aim}|${power}|${spin}|${side}|${k ? k.level + k.levels : 0}`;
  if (key === lastKey) return last;
  lastKey = key;
  last = run(balls, aim, power, spin, side, k);
  return last;
}

function run(rows: [number, number, number][], aim: number, power: number, spin: number, side: number, k: Knack | undefined): Trace | null {
  const balls: Ball[] = rows.map(([n, x, y]) => ({ n, x, y, on: true }));
  const cue = balls.find((b) => b.n === 0);
  if (!cue) return null;
  const read = poolGuide(k ?? { level: 1, xp: 0, gear: '', levels: 0, spin: 0, steady: 0 });
  // Every place the cue ball and the first ball it meets change course, in order.
  const cuePath: { at: Pt; kind: string }[] = [{ at: [cue.x, cue.y], kind: 'start' }];
  const objPath: { at: Pt; kind: string }[] = [];
  let hit = -1;
  simulate(balls, strike(aim, power, spin, side), undefined, (kind, _speed, _t, at) => {
    const c = at.find((q) => q[0] === 0);
    if (c) {
      if (kind === 'ball' && hit < 0) hit = at.find((q) => q[0] !== 0)?.[0] ?? -1;
      cuePath.push({ at: [c[1], c[2]], kind });
    }
    const o = hit >= 0 ? at.find((q) => q[0] === hit) : undefined;
    if (o) objPath.push({ at: [o[1], o[2]], kind });
  }, 6);
  cuePath.push({ at: [cue.x, cue.y], kind: 'end' });
  const obj = balls.find((b) => b.n === hit);
  if (obj?.on) objPath.push({ at: [obj.x, obj.y], kind: 'end' });
  const out: Trace = { first: [], hit, ghost: null, cueAfter: [], objAfter: [], bounces: [], drops: [] };
  // The first line: to the ghost ball, or (nothing met) to the first cushion.
  const meet = cuePath.findIndex((p) => p.kind === 'ball');
  const stop = meet >= 0 ? meet : Math.max(1, cuePath.findIndex((p) => p.kind !== 'start'));
  out.first = cuePath.slice(0, stop + 1).map((p) => p.at);
  if (meet >= 0) out.ghost = cuePath[meet].at;
  // After it: each ball on as far as you read, to its next ball, or into a pocket.
  const follow = (path: typeof cuePath, from: number): Pt[] => {
    const pts: Pt[] = [path[from].at];
    let left = read.after, bounced = meet < 0 ? 1 : 0;
    for (let i = from + 1; i < path.length && left > 0; i++) {
      const [ax, ay] = pts[pts.length - 1], [bx, by] = path[i].at, d = Math.hypot(bx - ax, by - ay);
      if (d > left) { pts.push([ax + ((bx - ax) * left) / d, ay + ((by - ay) * left) / d]); break; }
      left -= d;
      pts.push(path[i].at);
      if (path[i].kind === 'pocket') { out.drops.push(path[i].at); break; }
      if (path[i].kind === 'ball') break;
      if (path[i].kind === 'rail') { if (bounced++ >= read.bounces) break; out.bounces.push(path[i].at); }
    }
    return pts;
  };
  if (meet >= 0) {
    out.cueAfter = follow(cuePath, meet);
    if (objPath.length) out.objAfter = follow([{ at: objPath[0].at, kind: 'start' }, ...objPath.slice(1)], 0);
  } else if (read.bounces > 0 && cuePath[stop].kind === 'rail') out.cueAfter = follow(cuePath, stop);
  return out;
}

/** The pocket the ball you're about to hit is headed for, by the line through the ghost ball (the
 *  pocket called for the 8 unless you pick another). */
export function aimedPocket(ghost: Pt, ball: Pt): number {
  const dx = ball[0] - ghost[0], dy = ball[1] - ghost[1], n = Math.hypot(dx, dy) || 1;
  let best = -1, bestCos = 0.6;
  POCKETS.forEach((p, i) => {
    const px = p.x - ball[0], py = p.y - ball[1], d = Math.hypot(px, py) || 1, cos = (px * dx + py * dy) / (d * n);
    if (cos > bestCos) { bestCos = cos; best = i; }
  });
  return best;
}

/** Draws a trace: the first line (solid while the aim's held, dashed while it follows the pointer),
 *  the ghost ball, the paths after (fading), the cushion turns and drops. */
export function drawTrace(g: CanvasRenderingContext2D, t: Trace, locked: boolean): void {
  const line = (pts: Pt[], style: string, dash: number[]) => {
    if (pts.length < 2) return;
    g.strokeStyle = style; g.setLineDash(dash); g.beginPath(); g.moveTo(pts[0][0], pts[0][1]);
    for (const [x, y] of pts.slice(1)) g.lineTo(x, y);
    g.stroke(); g.setLineDash([]);
  };
  g.lineWidth = 0.003;
  line(t.first, 'rgba(255,255,255,0.6)', locked ? [] : [0.015, 0.012]);
  if (t.ghost) { g.strokeStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(t.ghost[0], t.ghost[1], R, 0, Math.PI * 2); g.stroke(); }
  line(t.objAfter, 'rgba(255,211,79,0.75)', []);
  line(t.cueAfter, 'rgba(255,255,255,0.35)', [0.01, 0.01]);
  g.fillStyle = 'rgba(255,255,255,0.5)';
  for (const [x, y] of t.bounces) { g.beginPath(); g.arc(x, y, 0.006, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = 'rgba(255,211,79,0.9)';
  for (const [x, y] of t.drops) { g.beginPath(); g.arc(x, y, 0.03, 0, Math.PI * 2); g.stroke(); }
}
