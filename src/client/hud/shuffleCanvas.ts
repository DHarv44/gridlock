// Shuffleboard on the table screen (hud/shuffleTable.ts builds the rest; shuffleDraw.ts draws), on
// its own canvas every frame: the far end close up, the whole board along the foot, the score along
// the top. Whoever's up, their weight sits waiting at the near end. Your throw, all mouse: press the
// left button on your weight and it's in your hand, following the mouse about your end of the board
// (up to your foul line); draw it back, push it forward and let go. It leaves your hand moving exactly
// as your hand was, and slides on from there: no guide, no meter, just the wax. How true it comes off
// your hand: your shuffleboard knack (games/barSkill.ts, on the server). The slide starts here the
// moment you let go; the server's (exact) slide takes over the replay when it comes back.
import { DECEL, DMAX, HAND_X, R, simulate, SPAN_Y, speedFor, START_X, type Weight } from '../../shared/games/shuffleboard';
import type { BarMatchView, ShuffleView } from '../../shared/protocol';
import { barSound, barSoundsReady } from './barSound';
import { drawBoard, drawWeight, layout, SIDE_COLOR, SIDE_NAME, toBoard } from './shuffleDraw';
import type { TableSend } from './tableFelt';

export const SHUFFLE_FELT = '<canvas class="bar-canvas" data-bar="shuffle"></canvas>';
/** The furthest off straight a throw goes (as the server allows). */
const MAX_ANGLE = 0.2;
/** Your hand's velocity is measured over this long (ms); slower than this forward (m/s) and you've put it down. */
const WINDOW_MS = 80, MIN_V = 0.05;
const REC_HZ = 100;

type Rec = NonNullable<ShuffleView['slide']>;
export const shuffleUi = {
  /** Your weight: where it is in your hand (or waiting). */
  x: START_X, y: 0, again: false,
  /** In your hand: your hand's recent track (ms, board metres). */
  hand: null as { t: number; x: number; y: number }[] | null,
  v: null as ShuffleView | null, bar: null as BarMatchView | null, send: null as TableSend | null,
  /** The last slide seen (null: not synced yet), and the one playing back. */
  seen: null as number | null,
  replay: null as { at: number; frames: Float64Array[]; ns: number[]; knocks: number[]; heard: number } | null,
};

export function shuffleSync(v: ShuffleView | undefined, bar: BarMatchView, send: TableSend): void {
  shuffleUi.v = v ?? null; shuffleUi.bar = bar; shuffleUi.send = send;
  const id = v?.slide?.id ?? 0;
  if (shuffleUi.seen === null) shuffleUi.seen = id;
  else if (v?.slide && id !== shuffleUi.seen) {
    // The server's slide: from your own let-go it carries on the one already moving.
    shuffleUi.seen = id; record(v.slide, shuffleUi.replay?.at); shuffleUi.x = START_X; shuffleUi.y = 0;
  }
  start();
}

/** Before you step up: the board. */
export function shuffleIdle(): void { shuffleUi.v = null; shuffleUi.bar = null; shuffleUi.seen = null; shuffleUi.replay = null; start(); }

export const replaying = () => !!shuffleUi.replay;
export const myThrow = () => {
  const b = shuffleUi.bar, v = shuffleUi.v;
  return !!b && !!v && !b.waiting && !b.over && !b.busy && !shuffleUi.replay && b.turn === b.you && v.thrown < 8;
};

/** Your hand's velocity over the last moment (m/s), down the board positive. */
function stroke(): { vx: number; vy: number } {
  const h = shuffleUi.hand;
  if (!h || h.length < 2) return { vx: 0, vy: 0 };
  const a = h[0], b = h[h.length - 1], dt = Math.max(16, b.t - a.t) / 1000;
  return { vx: (b.x - a.x) / dt, vy: (b.y - a.y) / dt };
}

/** It leaves your hand: moving forward, at your hand's speed and heading; else you put it down. */
function letGo(): void {
  const s = stroke(), v = shuffleUi.v, b = shuffleUi.bar;
  shuffleUi.hand = null;
  if (!myThrow() || !v || !b || s.vx <= MIN_V) { shuffleUi.x = START_X; return; }
  const speed = Math.min(speedFor(1), Math.sqrt(s.vx * s.vx + s.vy * s.vy));
  const power = (speed * speed) / (2 * DECEL * DMAX), angle = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, Math.atan2(s.vy, s.vx)));
  const { x, y } = shuffleUi;
  shuffleUi.send?.({ op: 'slide', n: Math.round(y * 1000), m: Math.round(angle * 10000), k: [Math.round(power * 1000), Math.round(x * 1000)] });
  // It's away now, not when the server answers.
  record({ id: -1, before: v.weights, n: b.you * 4 + Math.floor(v.thrown / 2), x, y, vx: speed * Math.cos(angle), vy: speed * Math.sin(angle) });
}

/** A slide played out here as on the server, every weight's place kept to play back from `at`. */
function record(sl: Rec, at = performance.now()): void {
  const ws: Weight[] = sl.before.map(([n, x, y]) => ({ n, x, y, on: true }));
  const frames: Float64Array[] = [], knocks: number[] = [];
  let next = 0;
  const snap = () => { const f = new Float64Array(ws.length * 3); ws.forEach((q, i) => { f[i * 3] = q.x; f[i * 3 + 1] = q.y; f[i * 3 + 2] = q.on ? 1 : 0; }); frames.push(f); };
  simulate(ws, sl.n, { x: sl.x ?? START_X, y: sl.y, vx: sl.vx, vy: sl.vy }, (t) => { if (t >= next) { snap(); next += 1 / REC_HZ; } }, (speed, t) => knocks.push(t, speed));
  snap();
  // Knocks already heard in the slide this one takes over stay heard.
  const t = (performance.now() - at) / 1000;
  let heard = 0;
  while (heard < knocks.length && knocks[heard] <= t) heard += 2;
  shuffleUi.replay = { at, frames, ns: ws.map((q) => q.n), knocks, heard };
}

let running = false;
function start(): void { if (!running) { running = true; barSoundsReady(); requestAnimationFrame(frame); } }
function frame(): void {
  const c = document.querySelector<HTMLCanvasElement>('canvas.bar-canvas[data-bar="shuffle"]');
  if (!c) { running = false; Object.assign(shuffleUi, { hand: null, replay: null, seen: null, x: START_X, y: 0 }); return; }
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
  /** The point on the whole board under the pointer (your weight's in that view). */
  const at = (e: PointerEvent) => {
    const { full, dpr } = views(c), r = c.getBoundingClientRect();
    return { ...toBoard(full, (e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr), full };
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
      // It follows your hand about your end of the board; your hand's movement is measured as you go.
      shuffleUi.x = Math.max(R, Math.min(HAND_X, p.x));
      shuffleUi.y = Math.max(-SPAN_Y, Math.min(SPAN_Y, p.y));
      shuffleUi.hand.push({ t, x: p.x, y: p.y });
      while (shuffleUi.hand.length > 2 && t - shuffleUi.hand[0].t > WINDOW_MS) shuffleUi.hand.shift();
      // Let go of the button, or carried to your foul line: it's away.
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

/** The weight waiting at the near end for whoever's up: yours where your hand has it, theirs set down. */
function waiting(): { n: number; x: number; y: number; held: boolean } | null {
  const b = shuffleUi.bar, v = shuffleUi.v;
  if (!b || !v || b.waiting || b.over || v.thrown >= 8 || shuffleUi.replay) return null;
  const n = b.turn * 4 + Math.floor(v.thrown / 2);
  return b.turn === b.you ? { n, x: shuffleUi.x, y: shuffleUi.y, held: !!shuffleUi.hand } : { n, x: START_X, y: 0, held: false };
}

function draw(c: HTMLCanvasElement): void {
  const g = c.getContext('2d')!;
  const { inset, full, dpr } = views(c);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  const ws = weightsNow(), up = waiting(), b = shuffleUi.bar, v = shuffleUi.v;
  for (const view of [inset, full]) {
    drawBoard(g, view, view === inset);
    if (up && up.x >= view.x0 - 0.05 && up.x <= view.x1 + 0.05) drawWeight(g, view, up.n, up.x, up.y, up.held ? 1 : 0.85);
    for (const [n, x, y] of ws) if (x >= view.x0 - 0.05 && x <= view.x1 + 0.05) drawWeight(g, view, n, x, y);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (b) header(g, c.width / dpr, b, v);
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
