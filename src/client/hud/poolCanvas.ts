// The pool table on the table screen (hud/barTables.ts builds the rest): the table from above, drawn on
// its own canvas every frame (poolHud.ts the things round it, poolGuide.ts the guide). Each shot the
// server sends is replayed from the balls it started with (games/pool.ts simulate: the same shot, to the
// bit), smoothly between its frames. Your shot: the cue in your hand (poolInput.ts: mouse), or A / D to
// turn it (Shift faster), W / S for power and Shoot (keys, the pad); the cue ball's face on the right
// for english, follow and draw. Ball in hand: drag the cue ball where you want it. Shooting the 8: the
// pocket it's headed for is called (click another pocket to call that).
import { HEAD_X, FOOT_X, L, MAX_SPEED, type Ball, placeable, POCKETS, R, rack, simulate, W } from '../../shared/games/pool';
import { barSound, barSoundsReady } from './barSound';
import type { BarMatchView, PoolView } from '../../shared/protocol';
import { aimedPocket, drawTrace, trace } from './poolGuide';
import { colourOf, COLOURS, drawCall, drawPull, drawSpin, drawTop, layout, type Layout } from './poolHud';
import { bindPool, PULL_MAX, stroke, STROKE_MS, strokeTick } from './poolInput';
import type { TableSend } from './tableFelt';

export const POOL_FELT = '<canvas class="bar-canvas" data-bar="pool"></canvas>';

/** What you've set up but not shot yet, and the replay in progress. */
export const poolUi = {
  aim: 0, power: 0.55, spin: 0, side: 0, again: false, stake: 0, game: '8ball' as PoolView['kind'],
  v: null as PoolView | null, bar: null as BarMatchView | null, send: null as TableSend | null,
  seen: -1, frames: [] as [number, number, number][][], replayAt: 0,
  pointer: null as { x: number; y: number } | null, held: new Set<string>(),
  /** The aim's held where it is (the pointer doesn't move it); how far the cue's drawn back (0..1);
   *  the stroke coming through; the shot sent and not back yet (since when). */
  locked: false, pull: 0, stroke: null as { at: number; from: number } | null, pending: false, pendingAt: 0,
  /** Ball in hand: the cue ball being dragged (table metres). The pocket called for the 8 (-1 none),
   *  and whether you picked it (else it follows the aim); this shot's a push out. */
  drag: null as { x: number; y: number } | null, call: -1, callSet: false, push: false,
  /** The replay's knocks still to be heard (sim seconds); when your own cue was heard. */
  knocks: [] as { kind: 'ball' | 'pocket' | 'break'; speed: number; t: number }[], cueAt: 0,
  lay: null as Layout | null,
};
const RACKED: Ball[] = rack(() => 0.5);

/** The latest view (each time the screen's built): a new shot starts its replay. */
export function poolSync(v: PoolView | undefined, bar: BarMatchView, send: TableSend): void {
  const was = poolUi.v;
  poolUi.v = v ?? null; poolUi.bar = bar; poolUi.send = send;
  const shot = v?.shot;
  if (shot && shot.id !== poolUi.seen) {
    poolUi.seen = shot.id;
    poolUi.pending = false;
    poolUi.callSet = false; poolUi.push = false;
    if (bar.busy) replay(shot);
  }
  if (!v?.hand || bar.turn !== bar.you) poolUi.drag = null;
  if (!v?.call || (was && was.call !== v.call)) poolUi.callSet = false;
  if (v?.push !== 'may') poolUi.push = false;
  start();
}

function replay(shot: NonNullable<PoolView['shot']>): void {
  const balls: Ball[] = shot.before.map(([n, x, y, on]) => ({ n, x, y, on: !!on }));
  const frames: [number, number, number][][] = [], knocks: typeof poolUi.knocks = [];
  simulate(balls, { vx: shot.vx, vy: shot.vy, spin: shot.spin, side: shot.side ?? 0 }, () => frames.push(balls.filter((b) => b.on).map((b) => [b.n, b.x, b.y])),
    (kind, speed, t) => { if (kind !== 'rail') knocks.push({ kind, speed, t }); });
  poolUi.frames = frames; poolUi.replayAt = performance.now();
  // The break: a full rack hit hard sounds as one crack, not a run of clacks.
  if (shot.before.filter((b) => b[3]).length >= 10 && Math.hypot(shot.vx, shot.vy) > 3) {
    const first = knocks.findIndex((k) => k.kind === 'ball');
    if (first >= 0) poolUi.knocks = [{ ...knocks[first], kind: 'break' }, ...knocks.filter((k, i) => i !== first && (k.kind !== 'ball' || k.t > knocks[first].t + 0.4))];
    else poolUi.knocks = knocks;
  } else poolUi.knocks = knocks;
  // The cue on the ball (yours was heard as you struck).
  if (performance.now() - poolUi.cueAt > 2500) barSound('cue', Math.hypot(shot.vx, shot.vy) / MAX_SPEED + 0.2);
  poolUi.cueAt = 0;
}

/** Before you sit down: the table racked. */
export function poolIdle(): void { poolUi.v = null; poolUi.bar = null; poolUi.frames = []; start(); }

export const myTurn = () => { const b = poolUi.bar; return !!b && !!poolUi.v && !b.waiting && !b.over && !b.busy && b.turn === b.you && !replaying(); };
export const myShot = () => myTurn() && poolUi.v!.push !== 'choose';
export const replaying = () => (performance.now() - poolUi.replayAt) / (1000 / 30) < poolUi.frames.length;
export const cueBall = () => poolUi.v?.balls.find((b) => b[0] === 0);
/** The balls as they lie (the cue ball where you're dragging it). */
export const ballsNow = (): [number, number, number][] => {
  const v = poolUi.v, d = poolUi.drag;
  return v ? v.balls.map((b) => (b[0] === 0 && d ? [0, d.x, d.y] : b)) : RACKED.map((b) => [b.n, b.x, b.y]);
};

/** Shoot (the button, Space): the cue comes through at the power set. */
export function shoot(): void { stroke(poolUi.power); }

let running = false;
function start(): void {
  if (running) return;
  running = true;
  barSoundsReady();
  window.addEventListener('keydown', keyDown, true);
  window.addEventListener('keyup', keyUp, true);
  requestAnimationFrame(frame);
}
const keyDown = (e: KeyboardEvent) => { if (['KeyA', 'KeyD', 'KeyW', 'KeyS'].includes(e.code)) poolUi.held.add(e.code); if (e.key === 'Shift') poolUi.held.add('Shift'); };
const keyUp = (e: KeyboardEvent) => { poolUi.held.delete(e.code); if (e.key === 'Shift') poolUi.held.delete('Shift'); };

function frame(): void {
  const c = document.querySelector<HTMLCanvasElement>('canvas.bar-canvas[data-bar="pool"]');
  if (!c) { running = false; poolUi.held.clear(); window.removeEventListener('keydown', keyDown, true); window.removeEventListener('keyup', keyUp, true); return; }
  poolUi.lay = layout(c);
  if (!c.dataset.bound) bindPool(c, (e) => toTable(c, e));
  strokeTick();
  hear();
  if (poolUi.pending && !poolUi.pendingAt) poolUi.pendingAt = performance.now();
  if (!poolUi.pending) poolUi.pendingAt = 0;
  else if (performance.now() - poolUi.pendingAt > 3000) poolUi.pending = false; // never came back: try again
  const fast = poolUi.held.has('Shift') ? 5 : 1;
  if (poolUi.held.has('KeyA')) { poolUi.aim -= 0.002 * fast; poolUi.locked = true; }
  if (poolUi.held.has('KeyD')) { poolUi.aim += 0.002 * fast; poolUi.locked = true; }
  if (poolUi.held.has('KeyW')) poolUi.power = Math.min(1, poolUi.power + 0.006);
  if (poolUi.held.has('KeyS')) poolUi.power = Math.max(0.03, poolUi.power - 0.006);
  draw(c, poolUi.lay);
  requestAnimationFrame(frame);
}

/** The replay's knocks that are due: a clack on the heels of another is one sound. */
let lastClack = 0;
function hear(): void {
  const t = (performance.now() - poolUi.replayAt) / 1000;
  while (poolUi.knocks.length && poolUi.knocks[0].t <= t) {
    const k = poolUi.knocks.shift()!;
    if (k.kind === 'ball') {
      if (k.speed < 0.04 || performance.now() - lastClack < 25) continue;
      lastClack = performance.now();
      barSound('clack', Math.min(1, k.speed / 2.5 + 0.08));
    } else barSound(k.kind, k.kind === 'break' ? 1 : Math.min(1, 0.45 + k.speed / 3));
  }
}

function toTable(c: HTMLCanvasElement, e: PointerEvent) {
  const { s, ox, oy, dpr } = poolUi.lay ?? layout(c), r = c.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * dpr - ox) / s, y: ((e.clientY - r.top) * dpr - oy) / s, px: (e.clientX - r.left) * dpr, py: (e.clientY - r.top) * dpr };
}

function draw(c: HTMLCanvasElement, l: Layout): void {
  const g = c.getContext('2d')!;
  const { s, ox, oy, dpr } = l;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.setTransform(s, 0, 0, s, ox, oy);
  // Rails, cushions, cloth, pockets, the head string and the foot spot.
  const rail = 0.16;
  g.fillStyle = '#4a2c18'; round(g, -L / 2 - rail, -W / 2 - rail, L + 2 * rail, W + 2 * rail, 0.06); g.fill();
  g.fillStyle = '#145a2c'; g.fillRect(-L / 2 - 0.04, -W / 2 - 0.04, L + 0.08, W + 0.08);
  g.fillStyle = '#1c7038'; g.fillRect(-L / 2, -W / 2, L, W);
  g.fillStyle = '#e8dcc0';
  for (let k = 1; k < 8; k++) if (k !== 4) for (const y of [-W / 2 - rail * 0.55, W / 2 + rail * 0.55]) dot(g, -L / 2 + (L * k) / 8, y, 0.008);
  for (let k = 1; k < 4; k++) for (const x of [-L / 2 - rail * 0.55, L / 2 + rail * 0.55]) dot(g, x, -W / 2 + (W * k) / 4, 0.008);
  g.fillStyle = '#060606';
  for (const p of POCKETS) dot(g, p.x, p.y, p.r * 0.95);
  const v = poolUi.v, mine = myShot();
  // Behind the line: shaded while that's where the cue ball has to go.
  if (mine && v?.hand === 'kitchen') { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(-L / 2, -W / 2, HEAD_X + L / 2, W); }
  g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 0.004;
  g.beginPath(); g.moveTo(HEAD_X, -W / 2); g.lineTo(HEAD_X, W / 2); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.25)'; dot(g, FOOT_X, 0, 0.006);
  // The balls: the replay, or where they lie (the cue ball where you're dragging it).
  const balls = replaying() ? replayed() : ballsNow();
  const k = poolUi.bar?.knack;
  if (mine && !poolUi.drag && !poolUi.pending) {
    // While the cue's drawn back, the guide plays the shot at the power you'd strike it with now.
    const power = poolUi.pull > 0.03 ? Math.max(0.03, Math.min(1, poolUi.pull)) : poolUi.power;
    const t = trace(balls, poolUi.aim, power, poolUi.spin, poolUi.side, k);
    if (t) {
      drawTrace(g, t, poolUi.locked);
      const eight = balls.find((b) => b[0] === 8);
      if (v?.call && !poolUi.callSet && t.hit === 8 && t.ghost && eight) poolUi.call = aimedPocket(t.ghost, [eight[1], eight[2]]);
      cue(g, balls);
    }
  }
  if (mine && v?.call && poolUi.call >= 0) drawCall(g, poolUi.call);
  for (const [n, x, y] of balls) ball(g, n, x, y, s);
  if (mine && poolUi.drag) {
    const d = poolUi.drag, ok = placeable(balls.map(([n, x, y]) => ({ n, x, y, on: true })), d.x, d.y, v!.hand === 'kitchen');
    if (!ok) { g.strokeStyle = '#ff5a4f'; g.lineWidth = 0.004; g.beginPath(); g.arc(d.x, d.y, R + 0.006, 0, Math.PI * 2); g.stroke(); }
  }
  // Round the table: the spin ball, the names and balls to pot, the cue drawn back.
  const b = poolUi.bar, w = c.width / dpr;
  if (!b) return;
  drawSpin(g, l, poolUi.spin, poolUi.side, k);
  drawTop(g, w, b, v, b.waiting ? 'Waiting for a challenger' : replaying() ? '' : b.said, (x, y, n, r) => ballPx(g, x, y, n, r));
  drawPull(g, w, c.height / dpr, poolUi.stroke ? poolUi.stroke.from : poolUi.pull);
}

/** The replay now: between the two frames either side of this moment (a ball gone into a pocket
 *  stays where it was last seen until its frame's up). */
function replayed(): [number, number, number][] {
  const t = (performance.now() - poolUi.replayAt) / (1000 / 30), i = Math.floor(t), f = t - i;
  const a = poolUi.frames[i], b = poolUi.frames[i + 1];
  if (!b) return a;
  return a.map(([n, x, y]) => { const q = b.find((o) => o[0] === n); return q ? [n, x + (q[1] - x) * f, y + (q[2] - y) * f] : [n, x, y]; });
}

/** The cue stick along the aim, drawn back as far as you've pulled it (coming through on the stroke). */
function cue(g: CanvasRenderingContext2D, balls: [number, number, number][]): void {
  const c = balls.find((b) => b[0] === 0);
  if (!c) return;
  const dx = Math.cos(poolUi.aim), dy = Math.sin(poolUi.aim);
  // Struck off centre: the tip sits a little to that side.
  const ox = -dy * poolUi.side * R * 0.6, oy = dx * poolUi.side * R * 0.6;
  const s = poolUi.stroke;
  const drawn = s ? s.from * (1 - Math.min(1, (performance.now() - s.at) / STROKE_MS)) : poolUi.pull;
  const back = R + (s ? 0.003 : 0.025) + drawn * PULL_MAX, x = c[1] + ox, y = c[2] + oy;
  g.strokeStyle = '#d8b27a'; g.lineWidth = 0.014; g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - dx * back, y - dy * back); g.lineTo(x - dx * (back + 1.1), y - dy * (back + 1.1)); g.stroke();
  g.strokeStyle = '#2a6fb5'; g.lineWidth = 0.012;
  g.beginPath(); g.moveTo(x - dx * back, y - dy * back); g.lineTo(x - dx * (back + 0.012), y - dy * (back + 0.012)); g.stroke();
  g.lineCap = 'butt';
}

function ball(g: CanvasRenderingContext2D, n: number, x: number, y: number, s: number): void {
  const stripe = n > 8;
  g.fillStyle = stripe ? COLOURS[0] : colourOf(n);
  dot(g, x, y, R);
  if (stripe) {
    g.save(); g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.clip();
    g.fillStyle = colourOf(n); g.fillRect(x - R, y - R * 0.55, 2 * R, R * 1.1); g.restore();
  }
  if (n && R * s > 6) {
    g.fillStyle = '#f4f1e8'; dot(g, x, y, R * 0.48);
    g.fillStyle = '#111'; g.font = `700 ${R * 0.62}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(n), x, y + R * 0.04);
  }
  // A highlight, and a dark edge.
  g.fillStyle = 'rgba(255,255,255,0.35)'; dot(g, x - R * 0.35, y - R * 0.35, R * 0.22);
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = R * 0.08; g.beginPath(); g.arc(x, y, R, 0, Math.PI * 2); g.stroke();
}
/** A ball in screen pixels (r px), for the rows along the top. */
function ballPx(g: CanvasRenderingContext2D, x: number, y: number, n: number, r: number): void {
  g.save(); g.translate(x, y); g.scale(r / R, r / R); ball(g, n, 0, 0, 1000); g.restore();
}

function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number): void { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
