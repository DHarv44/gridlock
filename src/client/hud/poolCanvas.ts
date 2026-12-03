// The pool table on the table screen (hud/barTables.ts builds the rest): the table from above, drawn on
// its own canvas every frame. Each shot the server sends is replayed from the balls it started with
// (games/pool.ts simulate: the same shot, to the bit), smoothly between its frames. Your shot: the cue
// in your hand (poolInput.ts: mouse), or A / D to turn it (Shift faster), W / S for power and Shoot
// (keys, the pad); the guide shows the first ball you'll hit and where it goes. Ball in hand: the cue
// ball follows the pointer, press to put it down.
import { type Ball, HEAD_X, FOOT_X, L, MAX_SPEED, placeable, POCKETS, R, rack, simulate, W } from '../../shared/games/pool';
import { barSound, barSoundsReady } from './barSound';
import type { BarMatchView, PoolView } from '../../shared/protocol';
import { bindPool, PULL_MAX, stroke, STROKE_MS, strokeTick } from './poolInput';
import type { TableSend } from './tableFelt';

export const POOL_FELT = '<canvas class="bar-canvas" data-bar="pool"></canvas>';
const COLOURS = ['#f4f1e8', '#e8b812', '#1f4fb5', '#c8261f', '#5b2a86', '#e46a12', '#1d7a3a', '#7a1f1f', '#151515'];
const colourOf = (n: number) => COLOURS[n > 8 ? n - 8 : n];

/** What you've set up but not shot yet, and the replay in progress. */
export const poolUi = {
  aim: 0, power: 0.55, spin: 0, placing: false, again: false, stake: 0,
  v: null as PoolView | null, bar: null as BarMatchView | null, send: null as TableSend | null,
  seen: -1, frames: [] as [number, number, number][][], replayAt: 0,
  pointer: null as { x: number; y: number } | null, held: new Set<string>(),
  /** The aim's held where it is (the pointer doesn't move it); how far the cue's drawn back (0..1);
   *  the stroke coming through; the shot sent and not back yet (since when). */
  locked: false, pull: 0, stroke: null as { at: number; from: number } | null, pending: false, pendingAt: 0,
  /** The replay's knocks still to be heard (sim seconds); when your own cue was heard. */
  knocks: [] as { kind: 'ball' | 'pocket' | 'break'; speed: number; t: number }[], cueAt: 0,
};
const RACKED: Ball[] = rack(() => 0.5);

/** The latest view (each time the screen's built): a new shot starts its replay. */
export function poolSync(v: PoolView | undefined, bar: BarMatchView, send: TableSend): void {
  poolUi.v = v ?? null; poolUi.bar = bar; poolUi.send = send;
  const shot = v?.shot;
  if (shot && shot.id !== poolUi.seen) {
    poolUi.seen = shot.id;
    poolUi.pending = false;
    if (bar.busy) {
      const balls: Ball[] = shot.before.map(([n, x, y, on]) => ({ n, x, y, on: !!on }));
      const frames: [number, number, number][][] = [], knocks: typeof poolUi.knocks = [];
      simulate(balls, { vx: shot.vx, vy: shot.vy, spin: shot.spin }, () => frames.push(balls.filter((b) => b.on).map((b) => [b.n, b.x, b.y])),
        (kind, speed, t) => { if (kind !== 'rail') knocks.push({ kind, speed, t }); });
      poolUi.frames = frames; poolUi.replayAt = performance.now();
      // The break: a full rack hit hard sounds as one crack, not a run of clacks.
      if (shot.before.filter((b) => b[3]).length >= 16 && Math.hypot(shot.vx, shot.vy) > 3) {
        const first = knocks.findIndex((k) => k.kind === 'ball');
        if (first >= 0) poolUi.knocks = [{ ...knocks[first], kind: 'break' }, ...knocks.filter((k, i) => i !== first && (k.kind !== 'ball' || k.t > knocks[first].t + 0.4))];
        else poolUi.knocks = knocks;
      } else poolUi.knocks = knocks;
      // The cue on the ball (yours was heard as you struck).
      if (performance.now() - poolUi.cueAt > 2500) barSound('cue', Math.hypot(shot.vx, shot.vy) / MAX_SPEED + 0.2);
      poolUi.cueAt = 0;
    }
  }
  if (!v?.hand || bar.turn !== bar.you) poolUi.placing = false;
  start();
}

/** Before you sit down: the table racked. */
export function poolIdle(): void { poolUi.v = null; poolUi.bar = null; poolUi.frames = []; start(); }

export const myShot = () => { const b = poolUi.bar; return !!b && !!poolUi.v && !b.waiting && !b.over && !b.busy && b.turn === b.you && !replaying(); };
export const replaying = () => (performance.now() - poolUi.replayAt) / (1000 / 30) < poolUi.frames.length;
export const cueBall = () => poolUi.v?.balls.find((b) => b[0] === 0);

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
  draw(c);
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

/** The canvas's scale and middle: metres to pixels. */
function view(c: HTMLCanvasElement) {
  const dpr = window.devicePixelRatio || 1, cw = c.clientWidth * dpr, ch = c.clientHeight * dpr;
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  const s = Math.min(cw / (L + 0.5), (ch - 40 * dpr) / (W + 0.5));
  return { s, ox: cw / 2, oy: ch / 2 + 16 * dpr, dpr };
}
function toTable(c: HTMLCanvasElement, e: PointerEvent) {
  const { s, ox, oy, dpr } = view(c), r = c.getBoundingClientRect();
  return { x: ((e.clientX - r.left) * dpr - ox) / s, y: ((e.clientY - r.top) * dpr - oy) / s };
}

function draw(c: HTMLCanvasElement): void {
  const g = c.getContext('2d')!;
  const { s, ox, oy, dpr } = view(c);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.setTransform(s, 0, 0, s, ox, oy);
  // Rails, cushions, cloth, pockets, the head string and the foot spot.
  const rail = 0.16;
  g.fillStyle = '#4a2c18'; round(g, -L / 2 - rail, -W / 2 - rail, L + 2 * rail, W + 2 * rail, 0.06); g.fill();
  g.fillStyle = '#17496d'; g.fillRect(-L / 2 - 0.04, -W / 2 - 0.04, L + 0.08, W + 0.08);
  g.fillStyle = '#1f5d8a'; g.fillRect(-L / 2, -W / 2, L, W);
  g.fillStyle = '#e8dcc0';
  for (let k = 1; k < 8; k++) if (k !== 4) for (const y of [-W / 2 - rail * 0.55, W / 2 + rail * 0.55]) dot(g, -L / 2 + (L * k) / 8, y, 0.008);
  for (let k = 1; k < 4; k++) for (const x of [-L / 2 - rail * 0.55, L / 2 + rail * 0.55]) dot(g, x, -W / 2 + (W * k) / 4, 0.008);
  g.fillStyle = '#060606';
  for (const p of POCKETS) dot(g, p.x, p.y, p.r * 0.95);
  g.strokeStyle = 'rgba(255,255,255,0.14)'; g.lineWidth = 0.004;
  g.beginPath(); g.moveTo(HEAD_X, -W / 2); g.lineTo(HEAD_X, W / 2); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.25)'; dot(g, FOOT_X, 0, 0.006);
  // The balls: the replay, or where they lie.
  const balls: [number, number, number][] = replaying() ? replayed() : poolUi.v ? poolUi.v.balls : RACKED.map((b) => [b.n, b.x, b.y]);
  if (myShot() && !poolUi.placing && !poolUi.pending) guide(g, balls);
  for (const [n, x, y] of balls) {
    if (n === 0 && myShot() && poolUi.placing) continue;
    ball(g, n, x, y, s);
  }
  if (myShot() && poolUi.placing && poolUi.pointer) {
    const p = poolUi.pointer, ok = placeable(balls.map(([n, x, y]) => ({ n, x, y, on: true })), p.x, p.y, poolUi.v!.hand === 'kitchen');
    g.globalAlpha = ok ? 0.85 : 0.4; ball(g, 0, p.x, p.y, s); g.globalAlpha = 1;
    if (!ok) { g.strokeStyle = '#ff5a4f'; g.lineWidth = 0.004; g.beginPath(); g.arc(p.x, p.y, R + 0.006, 0, Math.PI * 2); g.stroke(); }
  }
  // Who's who along the top: names, their kind of ball, whose shot; what just happened.
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const b = poolUi.bar, w = c.width / dpr;
  if (!b) return;
  // Drawing the cue back: how hard it'll go, under the table.
  const drawn = poolUi.stroke ? poolUi.stroke.from : poolUi.pull;
  if (drawn > 0) {
    const bw = 220, bx = (w - bw) / 2, by = c.height / dpr - 18;
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(bx - 2, by - 2, bw + 4, 10);
    g.fillStyle = drawn > 0.85 ? '#ff7a4f' : '#ffd34f'; g.fillRect(bx, by, bw * drawn, 6);
    g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,255,255,0.9)';
    g.fillText(`${Math.round(drawn * 100)}%`, bx - 8, by + 3);
  }
  g.font = '600 14px system-ui, sans-serif'; g.textBaseline = 'top';
  const groups = poolUi.v?.groups ?? [null, null];
  [0, 1].forEach((i) => {
    const label = `${b.names[i]}${groups[i] ? ` · ${groups[i]}` : ''}${b.wins[0] + b.wins[1] ? ` · ${b.wins[i]}` : ''}`;
    g.fillStyle = !b.waiting && !b.over && b.turn === i ? '#ffd34f' : 'rgba(255,255,255,0.75)';
    g.textAlign = i ? 'right' : 'left';
    g.fillText(`${!b.waiting && !b.over && b.turn === i ? '● ' : ''}${label}`, i ? w - 12 : 12, 8);
  });
  g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = '13px system-ui, sans-serif';
  g.fillText(b.waiting ? 'Waiting for a challenger' : replaying() ? '' : b.said, w / 2, 9);
}

/** The replay now: between the two frames either side of this moment (a ball gone into a pocket
 *  stays where it was last seen until its frame's up). */
function replayed(): [number, number, number][] {
  const t = (performance.now() - poolUi.replayAt) / (1000 / 30), i = Math.floor(t), f = t - i;
  const a = poolUi.frames[i], b = poolUi.frames[i + 1];
  if (!b) return a;
  return a.map(([n, x, y]) => { const q = b.find((o) => o[0] === n); return q ? [n, x + (q[1] - x) * f, y + (q[2] - y) * f] : [n, x, y]; });
}

/** The cue along the aim, drawn back as far as you've pulled it (coming through on the stroke); the line to the first ball it'll meet, the ghost
 *  ball where they touch, and the way that ball goes. */
function guide(g: CanvasRenderingContext2D, balls: [number, number, number][]): void {
  const cue = balls.find((b) => b[0] === 0);
  if (!cue) return;
  const dx = Math.cos(poolUi.aim), dy = Math.sin(poolUi.aim);
  let t = 4, hit: [number, number, number] | null = null;
  for (const b of balls) {
    if (b[0] === 0) continue;
    const fx = b[1] - cue[1], fy = b[2] - cue[2], along = fx * dx + fy * dy;
    if (along <= 0) continue;
    const off2 = fx * fx + fy * fy - along * along, rr = 4 * R * R;
    if (off2 > rr) continue;
    const d = along - Math.sqrt(rr - off2);
    if (d < t) { t = d; hit = b; }
  }
  // Or the cushion it reaches first.
  const wall = Math.min(dx ? ((dx > 0 ? L / 2 - R : -L / 2 + R) - cue[1]) / dx : 9, dy ? ((dy > 0 ? W / 2 - R : -W / 2 + R) - cue[2]) / dy : 9);
  if (!hit) t = Math.min(t, wall);
  const gx = cue[1] + dx * t, gy = cue[2] + dy * t;
  // Held where it is: a solid line; following the pointer: dashed.
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 0.003; g.setLineDash(poolUi.locked ? [] : [0.015, 0.012]);
  g.beginPath(); g.moveTo(cue[1], cue[2]); g.lineTo(gx, gy); g.stroke(); g.setLineDash([]);
  g.beginPath(); g.arc(gx, gy, R, 0, Math.PI * 2); g.stroke();
  if (hit) {
    const nx = hit[1] - gx, ny = hit[2] - gy, n = Math.hypot(nx, ny) || 1;
    g.strokeStyle = 'rgba(255,211,79,0.7)';
    g.beginPath(); g.moveTo(hit[1], hit[2]); g.lineTo(hit[1] + (nx / n) * 0.25, hit[2] + (ny / n) * 0.25); g.stroke();
  }
  // The cue stick.
  const s = poolUi.stroke;
  const drawn = s ? s.from * (1 - Math.min(1, (performance.now() - s.at) / STROKE_MS)) : poolUi.pull;
  const back = R + (s ? 0.003 : 0.025) + drawn * PULL_MAX;
  g.strokeStyle = '#d8b27a'; g.lineWidth = 0.014; g.lineCap = 'round';
  g.beginPath(); g.moveTo(cue[1] - dx * back, cue[2] - dy * back); g.lineTo(cue[1] - dx * (back + 1.1), cue[2] - dy * (back + 1.1)); g.stroke();
  g.strokeStyle = '#2a6fb5'; g.lineWidth = 0.012;
  g.beginPath(); g.moveTo(cue[1] - dx * back, cue[2] - dy * back); g.lineTo(cue[1] - dx * (back + 0.012), cue[2] - dy * (back + 0.012)); g.stroke();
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

function dot(g: CanvasRenderingContext2D, x: number, y: number, r: number): void { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
