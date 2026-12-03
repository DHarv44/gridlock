// Shuffleboard on the table screen (hud/barTables.ts builds the rest; shuffleDraw.ts draws), on its
// own canvas every frame: the far end close up, the whole board along the foot, the score along the
// top. Your throw: hold the right button and point where you want the weight to go; drag your weight
// across your end (or ◀ ▶) to pick where you let it go; hold the left button and the power meter
// runs up the board and back, showing how far it'd slide on its own; let go to throw. Slide (Space)
// starts the meter, again lets go. How fast the meter runs and how far the guide reads: your
// shuffleboard knack (games/barSkill.ts). Every slide is replayed from the server's (exact) start.
import { shuffleGuide, shuffleMeter } from '../../shared/games/barSkill';
import { DMAX, simulate, slide, SPAN_Y, START_X, THREE, type Weight } from '../../shared/games/shuffleboard';
import type { BarMatchView, ShuffleView } from '../../shared/protocol';
import { barSound, barSoundsReady } from './barSound';
import { drawBoard, drawPath, drawWeight, layout, SIDE_COLOR, SIDE_NAME, toBoard, toScreen, type BoardView } from './shuffleDraw';
import type { TableSend } from './tableFelt';

export const SHUFFLE_FELT = '<canvas class="bar-canvas" data-bar="shuffle"></canvas>';
/** The furthest off straight you can aim (as the server allows). */
const MAX_ANGLE = 0.2;
const REC_HZ = 100;

export const shuffleUi = {
  y: 0, angle: 0, aiming: false, dragging: false, again: false,
  meter: null as { at: number } | null,
  v: null as ShuffleView | null, bar: null as BarMatchView | null, send: null as TableSend | null,
  /** The last slide seen (null: not synced yet), and the one playing back. */
  seen: null as number | null,
  replay: null as { at: number; frames: Float64Array[]; ns: number[]; knocks: number[]; heard: number } | null,
};

const meterHz = () => (shuffleUi.bar?.knack ? shuffleMeter(shuffleUi.bar.knack) : 1.0);
/** The power meter now (0..1, up and back), or -1 while it isn't running. */
export function meterNow(): number {
  const m = shuffleUi.meter;
  if (!m) return -1;
  const phase = (((performance.now() - m.at) / 1000) * meterHz()) % 1;
  return 1 - Math.abs(phase * 2 - 1);
}

export function shuffleSync(v: ShuffleView | undefined, bar: BarMatchView, send: TableSend): void {
  const was = shuffleUi.v;
  shuffleUi.v = v ?? null; shuffleUi.bar = bar; shuffleUi.send = send;
  const id = v?.slide?.id ?? 0;
  if (shuffleUi.seen === null) shuffleUi.seen = id;
  else if (v?.slide && id !== shuffleUi.seen) { shuffleUi.seen = id; record(v.slide); }
  // A fresh frame: let go from the middle, straight down.
  if (v && was && v.frame !== was.frame) { shuffleUi.y = 0; shuffleUi.angle = 0; }
  start();
}

/** Before you step up: the board. */
export function shuffleIdle(): void { shuffleUi.v = null; shuffleUi.bar = null; shuffleUi.seen = null; shuffleUi.replay = null; start(); }

export const replaying = () => !!shuffleUi.replay;
export const myThrow = () => {
  const b = shuffleUi.bar, v = shuffleUi.v;
  return !!b && !!v && !b.waiting && !b.over && !b.busy && !shuffleUi.replay && b.turn === b.you && v.thrown < 8;
};

/** Slide (the button, Space): the first press starts the meter, the next lets go. */
export function slideWeight(): void {
  if (!myThrow()) return;
  if (!shuffleUi.meter) { shuffleUi.meter = { at: performance.now() }; return; }
  letGo();
}
export function nudge(dy: number): void { shuffleUi.y = Math.max(-SPAN_Y, Math.min(SPAN_Y, shuffleUi.y + dy)); }
export function turnAim(da: number): void { shuffleUi.angle = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, shuffleUi.angle + da)); }

function letGo(): void {
  const power = meterNow();
  shuffleUi.meter = null;
  if (!myThrow() || power < 0) return;
  shuffleUi.send?.({ op: 'slide', n: Math.round(shuffleUi.y * 1000), m: Math.round(shuffleUi.angle * 10000), k: [Math.round(power * 1000)] });
}

/** A slide played out here as on the server, every weight's place kept to play back. */
function record(sl: NonNullable<ShuffleView['slide']>): void {
  const ws: Weight[] = sl.before.map(([n, x, y]) => ({ n, x, y, on: true }));
  const frames: Float64Array[] = [], knocks: number[] = [];
  let next = 0;
  const snap = () => { const f = new Float64Array(ws.length * 3); ws.forEach((q, i) => { f[i * 3] = q.x; f[i * 3 + 1] = q.y; f[i * 3 + 2] = q.on ? 1 : 0; }); frames.push(f); };
  simulate(ws, sl.n, { y: sl.y, vx: sl.vx, vy: sl.vy }, (t) => { if (t >= next) { snap(); next += 1 / REC_HZ; } }, (speed, t) => knocks.push(t, speed));
  snap();
  shuffleUi.replay = { at: performance.now(), frames, ns: ws.map((q) => q.n), knocks, heard: 0 };
}

/** The guide: your weight's line down the board as far as your knack reads, then (better players)
 *  where it and the one it hits go after. Traced with the real slide at full power. */
let traceKey = '', traceOut: { mine: { x: number; y: number }[]; hit: { x: number; y: number }[]; after: { x: number; y: number }[] } = { mine: [], hit: [], after: [] };
function guide(): typeof traceOut {
  const v = shuffleUi.v, k = shuffleUi.bar?.knack;
  if (!v || !k) return { mine: [], hit: [], after: [] };
  const { reach, after } = shuffleGuide(k);
  const key = `${shuffleUi.y}|${shuffleUi.angle}|${reach}|${after}|${v.weights.map((q) => q.join(',')).join(';')}`;
  if (key === traceKey) return traceOut;
  traceKey = key;
  const ws: Weight[] = v.weights.map(([n, x, y]) => ({ n, x, y, on: true }));
  const n = 99, pts: Record<number, { x: number; y: number }[]> = {};
  let contact = -1, hitN = -1;
  const ev = simulate(ws, n, slide(shuffleUi.y, shuffleUi.angle, 1), () => {
    for (const q of ws) if (q.on) (pts[q.n] ??= []).push({ x: q.x, y: q.y });
  }, () => { if (contact < 0) contact = pts[n]?.length ?? 0; });
  hitN = ev.first;
  const cut = (p: { x: number; y: number }[], len: number) => {
    const out = p.slice(0, 1);
    let d = 0;
    for (let i = 1; i < p.length && d < len; i++) { d += Math.sqrt((p[i].x - p[i - 1].x) ** 2 + (p[i].y - p[i - 1].y) ** 2); out.push(p[i]); }
    return out;
  };
  const mine = pts[n] ?? [];
  const before = [{ x: START_X, y: shuffleUi.y }, ...(contact >= 0 ? mine.slice(0, contact) : mine)];
  traceOut = {
    mine: cut(before, reach),
    hit: after > 0 && hitN >= 0 && contact >= 0 ? cut((pts[hitN] ?? []).slice(contact > 0 ? contact - 1 : 0), after) : [],
    after: after > 0 && contact >= 0 ? cut(mine.slice(contact - 1), after) : [],
  };
  return traceOut;
}

let running = false;
function start(): void { if (!running) { running = true; barSoundsReady(); requestAnimationFrame(frame); } }
function frame(): void {
  const c = document.querySelector<HTMLCanvasElement>('canvas.bar-canvas[data-bar="shuffle"]');
  if (!c) { running = false; Object.assign(shuffleUi, { aiming: false, dragging: false, meter: null, replay: null, seen: null }); return; }
  if (shuffleUi.meter && !myThrow()) shuffleUi.meter = null;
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
  /** The point on the board under the pointer, in whichever view it's over. */
  const at = (e: PointerEvent) => {
    const { inset, full, dpr } = views(c), r = c.getBoundingClientRect();
    const X = (e.clientX - r.left) * dpr, Y = (e.clientY - r.top) * dpr;
    const v = Y > (inset.oy + full.oy) / 2 ? full : inset;
    return { ...toBoard(v, X, Y), v, X, Y };
  };
  const aimAt = (p: { x: number; y: number }) => { if (p.x > START_X + 0.3) turnAim(Math.atan2(p.y - shuffleUi.y, p.x - START_X) - shuffleUi.angle); };
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  c.addEventListener('pointerdown', (e) => {
    if (!myThrow()) return;
    const p = at(e);
    if (e.button === 2) { shuffleUi.aiming = true; aimAt(p); c.setPointerCapture(e.pointerId); return; }
    if (e.button !== 0) return;
    // On your weight (or behind your end's line): slide it across. Anywhere else: the meter.
    const w = toScreen(p.v, START_X, shuffleUi.y);
    if (p.v.s * 0.12 > Math.abs(p.X - w.X) && Math.abs(p.Y - w.Y) < p.v.s * 0.4) { shuffleUi.dragging = true; c.setPointerCapture(e.pointerId); return; }
    if (!shuffleUi.meter) { shuffleUi.meter = { at: performance.now() }; c.setPointerCapture(e.pointerId); }
  });
  c.addEventListener('pointermove', (e) => {
    const p = at(e);
    if (shuffleUi.aiming) aimAt(p);
    if (shuffleUi.dragging) nudge(p.y - shuffleUi.y);
  });
  c.addEventListener('pointerup', (e) => {
    if (e.button === 2) shuffleUi.aiming = false;
    else if (e.button === 0) { if (shuffleUi.dragging) shuffleUi.dragging = false; else if (shuffleUi.meter) letGo(); }
  });
  c.addEventListener('pointercancel', () => { shuffleUi.aiming = false; shuffleUi.dragging = false; shuffleUi.meter = null; });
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
    if (mine && b) {
      const t = guide();
      drawPath(g, view, t.mine, 'rgba(255,255,255,0.75)');
      drawPath(g, view, t.hit, 'rgba(255,211,79,0.85)', true);
      drawPath(g, view, t.after, 'rgba(255,255,255,0.45)', true);
      drawMeter(g, view);
      drawWeight(g, view, b.you * 4, START_X, shuffleUi.y, 0.9);
    }
    for (const [n, x, y] of ws) if (x >= view.x0 - 0.05 && x <= view.x1 + 0.05) drawWeight(g, view, n, x, y);
  }
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (b) header(g, c.width / dpr, b, v);
}

/** The meter as a mark down the board: how far the weight would slide on an empty board. */
function drawMeter(g: CanvasRenderingContext2D, view: BoardView): void {
  const p = meterNow();
  if (p < 0) return;
  const x = START_X + p * DMAX, a = toScreen(view, Math.min(x, view.x1), -0.3), z = toScreen(view, x, 0.3);
  if (x < view.x0 || x > view.x1 + 0.3) return;
  const good = x > THREE && x < 3.5 + 0.02;
  g.strokeStyle = x > 3.5 ? '#ff7a4f' : good ? '#7ddc7d' : '#ffd34f'; g.lineWidth = 3;
  g.beginPath(); g.moveTo(a.X, a.Y); g.lineTo(z.X, z.Y); g.stroke();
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
