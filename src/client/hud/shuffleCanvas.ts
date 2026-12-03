// Shuffleboard on the table screen (hud/shuffleTable.ts builds the rest; shuffleDraw.ts draws), on
// its own canvas every frame: the far end close up, the whole board along the foot, the score along
// the top. Your throw, all mouse: press the left button on your weight and it's in your hand, following
// the mouse about your end of the board; draw it back, then push it forward and let go (or carry it to
// the release line and it leaves your hand there). How fast and which way your hand was moving as it
// left is the throw: its speed and its heading. How far the guide reads along your stroke, and how
// true it slides off your hand: your shuffleboard knack (games/barSkill.ts). Every slide is replayed
// from the server's (exact) start.
import { shuffleGuide } from '../../shared/games/barSkill';
import { HAND_X, R, simulate, slide, SPAN_Y, START_X, type Weight } from '../../shared/games/shuffleboard';
import type { BarMatchView, ShuffleView } from '../../shared/protocol';
import { barSound, barSoundsReady } from './barSound';
import { drawBoard, drawPath, drawWeight, layout, SIDE_COLOR, SIDE_NAME, toBoard, toScreen, type BoardView } from './shuffleDraw';
import type { TableSend } from './tableFelt';

export const SHUFFLE_FELT = '<canvas class="bar-canvas" data-bar="shuffle"></canvas>';
/** The furthest off straight a throw goes (as the server allows). */
const MAX_ANGLE = 0.2;
/** Hand speed (screen px a second) for a full-power throw; the stroke measured over this long (ms). */
const FULL_PX = 1300, WINDOW_MS = 90;
const REC_HZ = 100;

export const shuffleUi = {
  /** Your weight: where it is in your hand (or waiting), and your stroke's heading now. */
  x: START_X, y: 0, angle: 0, again: false,
  /** In your hand: the pointer's recent track (ms, CSS px). */
  hand: null as { t: number; X: number; Y: number }[] | null,
  v: null as ShuffleView | null, bar: null as BarMatchView | null, send: null as TableSend | null,
  /** The last slide seen (null: not synced yet), and the one playing back. */
  seen: null as number | null,
  replay: null as { at: number; frames: Float64Array[]; ns: number[]; knocks: number[]; heard: number } | null,
};

export function shuffleSync(v: ShuffleView | undefined, bar: BarMatchView, send: TableSend): void {
  shuffleUi.v = v ?? null; shuffleUi.bar = bar; shuffleUi.send = send;
  const id = v?.slide?.id ?? 0;
  if (shuffleUi.seen === null) shuffleUi.seen = id;
  else if (v?.slide && id !== shuffleUi.seen) { shuffleUi.seen = id; record(v.slide); shuffleUi.x = START_X; shuffleUi.angle = 0; }
  start();
}

/** Before you step up: the board. */
export function shuffleIdle(): void { shuffleUi.v = null; shuffleUi.bar = null; shuffleUi.seen = null; shuffleUi.replay = null; start(); }

export const replaying = () => !!shuffleUi.replay;
export const myThrow = () => {
  const b = shuffleUi.bar, v = shuffleUi.v;
  return !!b && !!v && !b.waiting && !b.over && !b.busy && !shuffleUi.replay && b.turn === b.you && v.thrown < 8;
};

/** Your hand's movement over the last moment: speed (px/s) and heading, down the board positive. */
function stroke(): { speed: number; dx: number; dy: number } {
  const h = shuffleUi.hand;
  if (!h || h.length < 2) return { speed: 0, dx: 0, dy: 0 };
  const a = h[0], b = h[h.length - 1], dt = Math.max(16, b.t - a.t) / 1000;
  const dx = (b.X - a.X) / dt, dy = (b.Y - a.Y) / dt;
  return { speed: Math.sqrt(dx * dx + dy * dy), dx, dy };
}

/** It leaves your hand: moving forward, a throw at your hand's speed and heading; else you put it down. */
function letGo(): void {
  const s = stroke();
  shuffleUi.hand = null;
  if (!myThrow() || s.dx <= 0 || s.speed < FULL_PX * 0.03) { shuffleUi.x = START_X; return; }
  const power = Math.min(1, s.speed / FULL_PX), angle = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, Math.atan2(s.dy, s.dx)));
  shuffleUi.send?.({ op: 'slide', n: Math.round(shuffleUi.y * 1000), m: Math.round(angle * 10000), k: [Math.round(power * 1000), Math.round(shuffleUi.x * 1000)] });
}

/** A slide played out here as on the server, every weight's place kept to play back. */
function record(sl: NonNullable<ShuffleView['slide']>): void {
  const ws: Weight[] = sl.before.map(([n, x, y]) => ({ n, x, y, on: true }));
  const frames: Float64Array[] = [], knocks: number[] = [];
  let next = 0;
  const snap = () => { const f = new Float64Array(ws.length * 3); ws.forEach((q, i) => { f[i * 3] = q.x; f[i * 3 + 1] = q.y; f[i * 3 + 2] = q.on ? 1 : 0; }); frames.push(f); };
  simulate(ws, sl.n, { x: sl.x ?? START_X, y: sl.y, vx: sl.vx, vy: sl.vy }, (t) => { if (t >= next) { snap(); next += 1 / REC_HZ; } }, (speed, t) => knocks.push(t, speed));
  snap();
  shuffleUi.replay = { at: performance.now(), frames, ns: ws.map((q) => q.n), knocks, heard: 0 };
}

/** The guide along your stroke: your weight's line down the board as far as your knack reads, then
 *  (better players) where it and the one it hits go after. Traced with the real slide. */
type Pt = { x: number; y: number };
let traceKey = '', traceOut: { mine: Pt[]; hit: Pt[]; after: Pt[] } = { mine: [], hit: [], after: [] };
function guide(): typeof traceOut {
  const v = shuffleUi.v, k = shuffleUi.bar?.knack;
  if (!v || !k) return { mine: [], hit: [], after: [] };
  const { reach, after } = shuffleGuide(k);
  const ang = Math.round(shuffleUi.angle * 200) / 200, x = Math.round(shuffleUi.x * 100) / 100, y = Math.round(shuffleUi.y * 100) / 100;
  const key = `${x}|${y}|${ang}|${reach}|${after}|${v.weights.map((q) => q.join(',')).join(';')}`;
  if (key === traceKey) return traceOut;
  traceKey = key;
  const ws: Weight[] = v.weights.map(([n, wx, wy]) => ({ n, x: wx, y: wy, on: true }));
  const n = 99, pts: Record<number, Pt[]> = {};
  let contact = -1;
  const ev = simulate(ws, n, slide(y, ang, 1, x), () => { for (const q of ws) if (q.on) (pts[q.n] ??= []).push({ x: q.x, y: q.y }); },
    () => { if (contact < 0) contact = pts[n]?.length ?? 0; });
  const cut = (p: Pt[], len: number) => {
    const out = p.slice(0, 1);
    let d = 0;
    for (let i = 1; i < p.length && d < len; i++) { d += Math.sqrt((p[i].x - p[i - 1].x) ** 2 + (p[i].y - p[i - 1].y) ** 2); out.push(p[i]); }
    return out;
  };
  const mine = pts[n] ?? [];
  const first = [{ x, y }, ...(contact >= 0 ? mine.slice(0, contact) : mine)];
  traceOut = {
    mine: cut(first, reach),
    hit: after > 0 && ev.first >= 0 && contact > 0 ? cut((pts[ev.first] ?? []).slice(contact - 1), after) : [],
    after: after > 0 && contact > 0 ? cut(mine.slice(contact - 1), after) : [],
  };
  return traceOut;
}

let running = false;
function start(): void { if (!running) { running = true; barSoundsReady(); requestAnimationFrame(frame); } }
function frame(): void {
  const c = document.querySelector<HTMLCanvasElement>('canvas.bar-canvas[data-bar="shuffle"]');
  if (!c) { running = false; Object.assign(shuffleUi, { hand: null, replay: null, seen: null, x: START_X }); return; }
  if (shuffleUi.hand && !myThrow()) { shuffleUi.hand = null; shuffleUi.x = START_X; }
  if (!c.dataset.bound) bind(c);
  draw(c);
  requestAnimationFrame(frame);
}

function views(c: HTMLCanvasElement) {
  const dpr = window.devicePixelRatio || 1, cw = c.clientWidth * dpr, ch = c.clientHeight * dpr;
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  return { ...layout(cw, ch, dpr), dpr };
}

function bind(c: HTMLCanvasElement): void {
  c.dataset.bound = '1';
  /** The point on the whole board under the pointer (your weight's in that view), and the pointer (CSS px). */
  const at = (e: PointerEvent) => {
    const { full, dpr } = views(c), r = c.getBoundingClientRect();
    const X = e.clientX - r.left, Y = e.clientY - r.top;
    return { ...toBoard(full, X * dpr, Y * dpr), full, X, Y };
  };
  let was = 0;
  const follow = (e: PointerEvent) => {
    const left = !!(e.buttons & 1), p = at(e), t = performance.now();
    if (left && !(was & 1) && myThrow()) {
      // Pressed on your weight: it's in your hand.
      const grab = 3 * R + 6 / p.full.s;
      if (Math.abs(p.x - shuffleUi.x) < grab * 2 && Math.abs(p.y - shuffleUi.y) < grab * 2) shuffleUi.hand = [];
    }
    if (shuffleUi.hand) {
      // It follows your hand about your end of the board; the stroke's measured as you go.
      shuffleUi.x = Math.max(R, Math.min(HAND_X, p.x));
      shuffleUi.y = Math.max(-SPAN_Y, Math.min(SPAN_Y, p.y));
      shuffleUi.hand.push({ t, X: p.X, Y: p.Y });
      while (shuffleUi.hand.length > 2 && t - shuffleUi.hand[0].t > WINDOW_MS) shuffleUi.hand.shift();
      const s = stroke();
      if (s.dx > 0) shuffleUi.angle = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, Math.atan2(s.dy, s.dx)));
      // Let go of the button, or carried to the release line: it's away.
      if (!left || p.x >= HAND_X) letGo();
    }
    was = e.buttons;
  };
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); follow(e); });
  c.addEventListener('pointermove', follow);
  c.addEventListener('pointerup', follow);
  c.addEventListener('pointercancel', () => { was = 0; shuffleUi.hand = null; shuffleUi.x = START_X; });
}

/** The weights now: the replay's frame, or the board as it lies. */
function weightsNow(): [number, number, number][] {
  const r = shuffleUi.replay;
  if (r) {
    const t = (performance.now() - r.at) / 1000;
    while (r.heard < r.knocks.length && r.knocks[r.heard] <= t) { barSound('clack', Math.min(1, r.knocks[r.heard + 1] / 2.5)); r.heard += 2; }
    const i = Math.floor(t * REC_HZ);
    if (i >= r.frames.length) { shuffleUi.replay = null; return shuffleUi.v?.weights ?? []; }
    const f = r.frames[i];
    return r.ns.map((n, k): [number, number, number] => [n, f[k * 3], f[k * 3 + 1]]).filter((_, k) => f[k * 3 + 2] > 0);
  }
  return shuffleUi.v?.weights ?? [];
}

function draw(c: HTMLCanvasElement): void {
  const g = c.getContext('2d')!;
  const { inset, full, dpr } = views(c);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  const ws = weightsNow(), mine = myThrow(), b = shuffleUi.bar, v = shuffleUi.v;
  for (const view of [inset, full]) {
    drawBoard(g, view, view === inset);
    if (view === full) releaseLine(g, view, mine);
    if (mine && b) {
      const t = guide();
      drawPath(g, view, t.mine, 'rgba(255,255,255,0.75)');
      drawPath(g, view, t.hit, 'rgba(255,211,79,0.85)', true);
      drawPath(g, view, t.after, 'rgba(255,255,255,0.45)', true);
      drawWeight(g, view, b.you * 4, shuffleUi.x, shuffleUi.y, shuffleUi.hand ? 1 : 0.85);
      if (view === full && shuffleUi.hand) power(g, view);
    }
    for (const [n, x, y] of ws) if (x >= view.x0 - 0.05 && x <= view.x1 + 0.05) drawWeight(g, view, n, x, y);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (b) header(g, c.width / dpr, b, v);
}

/** Where your hand has to have let go by: a faint line across your end. */
function releaseLine(g: CanvasRenderingContext2D, view: BoardView, mine: boolean): void {
  const a = toScreen(view, HAND_X, -0.25), z = toScreen(view, HAND_X, 0.25);
  g.strokeStyle = mine ? 'rgba(255,255,255,0.35)' : 'rgba(255,255,255,0.12)'; g.lineWidth = 1; g.setLineDash([4, 4]);
  g.beginPath(); g.moveTo(a.X, a.Y); g.lineTo(z.X, z.Y); g.stroke(); g.setLineDash([]);
}

/** Your stroke's speed, a bar under the board while the weight's in your hand. */
function power(g: CanvasRenderingContext2D, view: BoardView): void {
  const s = stroke(), p = s.dx > 0 ? Math.min(1, s.speed / FULL_PX) : 0;
  const a = toScreen(view, 0, 0.42), w = toScreen(view, 1.6, 0).X - a.X;
  g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(a.X, a.Y, w, 6);
  g.fillStyle = p > 0.85 ? '#ff7a4f' : '#ffd34f'; g.fillRect(a.X, a.Y, w * p, 6);
}

/** The names and scores along the top, weights left, the hammer, what's happened. */
function header(g: CanvasRenderingContext2D, w: number, b: BarMatchView, v: ShuffleView | null): void {
  g.textBaseline = 'top';
  [0, 1].forEach((i) => {
    const up = !b.waiting && !b.over && b.turn === i;
    g.textAlign = i ? 'right' : 'left';
    const x = i ? w - 12 : 12;
    g.fillStyle = up ? '#ffd34f' : 'rgba(255,255,255,0.8)'; g.font = '600 14px system-ui, sans-serif';
    const hammer = v && v.thrown < 8 && v.first !== i ? ' · hammer' : '';
    g.fillText(`${up ? '● ' : ''}${b.names[i]}${i === b.you ? ` (${SIDE_NAME[i]})` : ''}${b.wins[0] + b.wins[1] ? ` · ${b.wins[i]}` : ''}${hammer}`, x, 8);
    if (!v) return;
    g.font = '700 22px system-ui, sans-serif'; g.fillStyle = SIDE_COLOR[i];
    g.fillText(String(v.score[i]), x, 26);
    // Weights still to throw this frame.
    const left = 4 - Math.floor((v.thrown + (i === v.first ? 1 : 0)) / 2);
    for (let k = 0; k < left; k++) { g.beginPath(); g.arc(i ? x - 44 - k * 13 : x + 44 + k * 13, 39, 5, 0, Math.PI * 2); g.fill(); }
  });
  g.textAlign = 'center'; g.font = '13px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fillText(b.waiting ? 'Waiting for a challenger' : shuffleUi.replay ? '' : b.said, w / 2, 9);
  if (v) { g.font = '11px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillText(`Frame ${v.frame} · first to 15`, w / 2, 28); }
  const k = b.knack;
  if (k) {
    g.textAlign = 'right'; g.textBaseline = 'bottom'; g.font = '600 12px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.75)';
    const h = g.canvas.height / (window.devicePixelRatio || 1);
    g.fillText(`Shuffleboard ${k.level}${k.levels ? ` +${k.levels}` : ''}${k.gear ? ` · ${k.gear}` : ''}`, w - 12, h - 8);
  }
}
