// Shuffleboard on the table screen (hud/shuffleTable.ts builds the rest; shuffleDraw.ts draws), on
// its own canvas every frame: the far end close up, the whole board along the foot, the score along
// the top. Whoever's up, their weight sits waiting at the near end. Your throw, all mouse: press the
// left button on your weight and your hand grips it, following the mouse about your end of the board
// up to the release line; draw it back, push it forward and let go (or carry it to the line). It
// leaves your hand moving exactly as your hand was, and slides on: no guide, no meter, just the wax.
// How true it comes off your hand: your shuffleboard knack (games/barSkill.ts, on the server). The
// other side's hand shows the same way: their weight moves as they move it (sent on by the server),
// and their throw plays as the push off their hand before it slides. Your own slide starts here the
// moment you let go; the server's (exact) slide takes over the replay when it comes back.
import { DECEL, DMAX, HAND_X, R, simulate, SPAN_Y, speedFor, START_X, type Weight } from '../../shared/games/shuffleboard';
import type { BarMatchView, ShuffleView } from '../../shared/protocol';
import { barSound, barSoundsReady } from './barSound';
import { drawBoard, drawHand, drawWeight, layout, SIDE_COLOR, SIDE_NAME, toBoard } from './shuffleDraw';
import type { TableSend } from './tableFelt';

export const SHUFFLE_FELT = '<canvas class="bar-canvas" data-bar="shuffle"></canvas>';
/** The furthest off straight a throw goes (as the server allows). */
const MAX_ANGLE = 0.2;
/** Your hand's velocity is measured over this long (ms); slower than this forward (m/s) and you've put it down. */
const WINDOW_MS = 80, MIN_V = 0.05;
/** How often your hand's sent on for the other side to watch (ms). */
const SEND_MS = 50;
const REC_HZ = 100;

type Rec = NonNullable<ShuffleView['slide']>;
type P = { x: number; y: number };
/** The other side's throw before it slides: lined up (from → back), then pushed off the hand (back → rel). */
interface Windup { from: P; back: P; dir: P; a: number; b: number; v: number; lead: number; n: number }
export const shuffleUi = {
  /** Your weight: where it is in your hand (or waiting). */
  x: START_X, y: 0, again: false,
  /** In your hand: your hand's recent track (ms, board metres); when it was last sent on. */
  hand: null as { t: number; x: number; y: number }[] | null, sent: 0,
  /** The other side's weight as you see it, following their hand. */
  them: { x: START_X, y: 0 } as P,
  /** The pointer over your weight, ready to grip it. */
  over: false,
  v: null as ShuffleView | null, bar: null as BarMatchView | null, send: null as TableSend | null,
  /** The last slide seen (null: not synced yet), and the one playing back (`at`: when it left the hand). */
  seen: null as number | null,
  replay: null as { at: number; frames: Float64Array[]; ns: number[]; knocks: number[]; heard: number; mine: boolean; windup: Windup | null } | null,
};

export function shuffleSync(v: ShuffleView | undefined, bar: BarMatchView, send: TableSend): void {
  shuffleUi.v = v ?? null; shuffleUi.bar = bar; shuffleUi.send = send;
  const id = v?.slide?.id ?? 0;
  if (shuffleUi.seen === null) shuffleUi.seen = id;
  else if (v?.slide && id !== shuffleUi.seen) {
    shuffleUi.seen = id;
    const r = shuffleUi.replay;
    // Your own let-go: the server's slide carries on the one already moving. Theirs: their push first.
    if (r?.mine) record(v.slide, r.at, null);
    else { const wu = windup(v.slide, Math.hypot(shuffleUi.them.x - START_X, shuffleUi.them.y) > 0.01); record(v.slide, performance.now() + wu.lead * 1000, wu); }
    shuffleUi.x = START_X; shuffleUi.y = 0; shuffleUi.them = { x: START_X, y: 0 };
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
  if (!myThrow() || !v || !b || s.vx <= MIN_V) { shuffleUi.x = START_X; shuffleUi.send?.({ op: 'hand', n: -1 }); return; }
  const speed = Math.min(speedFor(1), Math.sqrt(s.vx * s.vx + s.vy * s.vy));
  const power = (speed * speed) / (2 * DECEL * DMAX), angle = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, Math.atan2(s.vy, s.vx)));
  const { x, y } = shuffleUi;
  shuffleUi.send?.({ op: 'slide', n: Math.round(y * 1000), m: Math.round(angle * 10000), k: [Math.round(power * 1000), Math.round(x * 1000)] });
  // It's away now, not when the server answers.
  record({ id: -1, before: v.weights, n: b.you * 4 + Math.floor(v.thrown / 2), x, y, vx: speed * Math.cos(angle), vy: speed * Math.sin(angle) }, performance.now(), null);
  shuffleUi.replay!.mine = true;
}

/** Their push before the slide: a regular picks it up off the end and lines up first; a player was
 *  already moving it (their hand's been on your screen), so just the last of the push. */
function windup(sl: Rec, moving: boolean): Windup {
  const v = Math.max(0.05, Math.hypot(sl.vx, sl.vy)), dir = { x: sl.vx / v, y: sl.vy / v };
  const from = { ...shuffleUi.them }, rel = { x: sl.x, y: sl.y };
  const reach = moving ? Math.max(0, (rel.x - from.x) / Math.max(0.2, dir.x)) : Math.min(0.32, Math.max(0, rel.x - R - 0.02) / Math.max(0.2, dir.x));
  const back = moving ? from : { x: rel.x - dir.x * reach, y: rel.y - dir.y * reach };
  const a = moving ? 0 : 0.8, d = moving ? Math.hypot(rel.x - from.x, rel.y - from.y) : reach, b = d > 0.005 ? (2 * d) / v : 0;
  const pd = moving && d > 0.005 ? { x: (rel.x - from.x) / d, y: (rel.y - from.y) / d } : dir;
  return { from, back, dir: pd, a, b, v, lead: a + b, n: sl.n };
}
/** Where their weight is `t` seconds into the windup. */
function windupAt(w: Windup, t: number): P {
  if (t < w.a) { const k = t / w.a, e = k * k * (3 - 2 * k); return { x: w.from.x + (w.back.x - w.from.x) * e, y: w.from.y + (w.back.y - w.from.y) * e }; }
  const u = Math.min(w.b, t - w.a), dist = w.b > 0 ? 0.5 * (w.v / w.b) * u * u : 0;
  return { x: w.back.x + w.dir.x * dist, y: w.back.y + w.dir.y * dist };
}

/** A slide played out here as on the server, every weight's place kept to play back from `at`. */
function record(sl: Rec, at: number, wu: Windup | null): void {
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
  shuffleUi.replay = { at, frames, ns: ws.map((q) => q.n), knocks, heard, mine: false, windup: wu };
}

let running = false, lastT = 0;
function start(): void { if (!running) { running = true; barSoundsReady(); requestAnimationFrame(frame); } }
function frame(): void {
  const c = document.querySelector<HTMLCanvasElement>('canvas.bar-canvas[data-bar="shuffle"]');
  if (!c) { running = false; Object.assign(shuffleUi, { hand: null, replay: null, seen: null, x: START_X, y: 0, them: { x: START_X, y: 0 } }); return; }
  if (shuffleUi.hand && !myThrow()) { shuffleUi.hand = null; shuffleUi.x = START_X; }
  // Their weight follows their hand (smoothed between the server's updates).
  const now = performance.now(), dt = Math.min(0.1, (now - (lastT || now)) / 1000), h = shuffleUi.v?.hand;
  lastT = now;
  if (!shuffleUi.replay) {
    const to = h ? { x: h[0], y: h[1] } : { x: START_X, y: 0 }, k = 1 - Math.exp(-dt * 18);
    shuffleUi.them = { x: shuffleUi.them.x + (to.x - shuffleUi.them.x) * k, y: shuffleUi.them.y + (to.y - shuffleUi.them.y) * k };
  }
  c.style.cursor = shuffleUi.hand ? 'none' : shuffleUi.over && myThrow() ? 'grab' : '';
  if (!c.dataset.bound) bind(c);
  // Not laid out yet (the pane just opened): nothing to draw into, and a board scaled below zero.
  if (c.clientWidth > 0 && c.clientHeight > 0) draw(c);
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
    const grab = 3 * R + 6 / p.full.s;
    shuffleUi.over = Math.abs(p.x - shuffleUi.x) < grab * 2 && Math.abs(p.y - shuffleUi.y) < grab * 2;
    // Pressed on your weight: your hand grips it.
    if (left && !(was & 1) && myThrow() && shuffleUi.over) { shuffleUi.hand = []; shuffleUi.sent = 0; }
    if (shuffleUi.hand) {
      // It follows your hand about your end of the board; your hand's movement is measured as you go.
      shuffleUi.x = Math.max(R, Math.min(HAND_X, p.x));
      shuffleUi.y = Math.max(-SPAN_Y, Math.min(SPAN_Y, p.y));
      shuffleUi.hand.push({ t, x: p.x, y: p.y });
      while (shuffleUi.hand.length > 2 && t - shuffleUi.hand[0].t > WINDOW_MS) shuffleUi.hand.shift();
      if (t - shuffleUi.sent >= SEND_MS) { shuffleUi.sent = t; shuffleUi.send?.({ op: 'hand', n: Math.round(shuffleUi.x * 1000), m: Math.round(shuffleUi.y * 1000) }); }
      // Let go of the button, or carried to the release line: it's away.
      if (!left || p.x >= HAND_X) letGo();
    }
    was = e.buttons;
  };
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); follow(e); });
  c.addEventListener('pointermove', follow);
  c.addEventListener('pointerup', follow);
  c.addEventListener('pointerleave', () => { shuffleUi.over = false; });
  c.addEventListener('pointercancel', () => { was = 0; if (shuffleUi.hand) shuffleUi.send?.({ op: 'hand', n: -1 }); shuffleUi.hand = null; shuffleUi.x = START_X; });
}

/** The weights now: the replay's frame (their push first), or the board as it lies; and a weight in
 *  someone's hand, if one is. */
function weightsNow(): { ws: [number, number, number][]; held: P | null } {
  const r = shuffleUi.replay;
  if (r) {
    const t = (performance.now() - r.at) / 1000;
    if (t < 0 && r.windup) {
      const f = r.frames[0], p = windupAt(r.windup, r.windup.lead + t);
      const ws = r.ns.map((n, k): [number, number, number] => (n === r.windup!.n ? [n, p.x, p.y] : [n, f[k * 3], f[k * 3 + 1]]));
      return { ws, held: p };
    }
    while (r.heard < r.knocks.length && r.knocks[r.heard] <= t) { barSound('clack', Math.min(1, r.knocks[r.heard + 1] / 2.5)); r.heard += 2; }
    const i = Math.max(0, Math.floor(t * REC_HZ));
    if (i >= r.frames.length) { shuffleUi.replay = null; return { ws: shuffleUi.v?.weights ?? [], held: null }; }
    const f = r.frames[i];
    return { ws: r.ns.map((n, k): [number, number, number] => [n, f[k * 3], f[k * 3 + 1]]).filter((_, k) => f[k * 3 + 2] > 0), held: null };
  }
  return { ws: shuffleUi.v?.weights ?? [], held: null };
}

/** The weight waiting at the near end for whoever's up: yours where your hand has it, theirs where theirs does. */
function waiting(): { n: number; x: number; y: number; held: boolean } | null {
  const b = shuffleUi.bar, v = shuffleUi.v;
  if (!b || !v || b.waiting || b.over || v.thrown >= 8 || shuffleUi.replay) return null;
  const n = b.turn * 4 + Math.floor(v.thrown / 2);
  return b.turn === b.you ? { n, x: shuffleUi.x, y: shuffleUi.y, held: !!shuffleUi.hand } : { n, ...shuffleUi.them, held: !!v.hand };
}

function draw(c: HTMLCanvasElement): void {
  const g = c.getContext('2d')!;
  const { inset, full, dpr } = views(c);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  const { ws, held } = weightsNow(), up = waiting(), b = shuffleUi.bar, v = shuffleUi.v;
  for (const view of [inset, full]) {
    drawBoard(g, view, view === inset);
    if (up && up.x >= view.x0 - 0.05 && up.x <= view.x1 + 0.05) drawWeight(g, view, up.n, up.x, up.y);
    for (const [n, x, y] of ws) if (x >= view.x0 - 0.05 && x <= view.x1 + 0.05) drawWeight(g, view, n, x, y);
  }
  // A hand on the weight being moved: yours (it's your cursor), or theirs.
  if (up?.held) drawHand(g, full, up.x, up.y, true);
  if (held) drawHand(g, full, held.x, held.y, true);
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
