// The dartboard on the table screen (hud/barTables.ts builds the rest), drawn on its own canvas every
// frame: the board face on, this turn's darts in it, the scores along the top. Your throw: hold the
// right button and move to aim (your hand drifts round that spot: the ring shows where it'd go now);
// hold the left button and the power meter beside the board runs up and down; let go to throw. Too
// soft and it drops low, too hard and it flies high. Throw (Space) starts the meter, again lets go.
// How much your hand sways, how fast the meter runs: your darts knack (games/barSkill.ts). Millimetres,
// the bull at (0, 0), +y up the board (games/darts.ts).
import { dartsMeter, dartsSway, METER_BEST, METER_MM } from '../../shared/games/barSkill';
import { BOARD, aimFor, shownAgain, target } from '../../shared/games/darts';
import type { BarMatchView, DartsView } from '../../shared/protocol';
import { barSound, barSoundsReady } from './barSound';
import { drawFace } from './dartsBoard';
import { playReplay } from './dartReplay';
import type { TableSend } from './tableFelt';

export const DARTS_FELT = '<canvas class="bar-canvas" data-bar="darts"></canvas>';
/** How far your hand drifts (mm), how fast the meter runs: your knack, or a beginner's. */
const sway = () => (dartsUi.bar?.knack ? dartsSway(dartsUi.bar.knack) : 16);
const meterHz = () => (dartsUi.bar?.knack ? dartsMeter(dartsUi.bar.knack) : 1.25);
/** The power meter now (0..1, up and down from 0), or -1 while it isn't running. */
export function meterNow(): number {
  const m = dartsUi.meter;
  if (!m) return -1;
  const phase = (((performance.now() - m.at) / 1000) * meterHz()) % 1;
  return 1 - Math.abs(phase * 2 - 1);
}

export const dartsUi = {
  aim: null as { x: number; y: number } | null, holding: false, stake: 0, again: false,
  /** The power meter running since then (the left button, or Throw, held). */
  meter: null as { at: number } | null,
  v: null as DartsView | null, bar: null as BarMatchView | null, send: null as TableSend | null,
  /** The score the aim was picked for (a new turn picks again). */
  for: -1,
  /** This turn's darts as last seen (null: not seen yet), how many have landed on the board here, the
   *  ones still to land (each with its thud, a big one replayed first), a replay running. */
  prev: null as [number, number, string][] | null, down: 0, queue: [] as [number, number, string][], playing: false,
};

const landed = () => (dartsUi.v?.darts ?? []).slice(0, dartsUi.down);
const same = (a: [number, number, string], b: [number, number, string]) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

/** New darts in the view: on from the ones before (or a fresh turn), queued to land. */
function arrivals(darts: [number, number, string][]): void {
  const prev = dartsUi.prev;
  dartsUi.prev = darts;
  if (!prev) { dartsUi.down = darts.length; dartsUi.queue = []; return; }
  const more = prev.length <= darts.length && prev.every((d, i) => same(d, darts[i]));
  if (!more) { dartsUi.down = 0; dartsUi.queue = [...darts]; return; }
  dartsUi.queue.push(...darts.slice(prev.length));
}

/** The next dart down: a thud, or (a bull, treble or double) its replay first. */
function land(c: HTMLCanvasElement): void {
  if (dartsUi.playing || !dartsUi.queue.length) return;
  const d = dartsUi.queue.shift()!;
  if (shownAgain(d[2]) && c.parentElement) {
    dartsUi.playing = true;
    playReplay(c.parentElement, d[0], d[1], d[2], landed().map(([x, y]) => [x, y]), () => { dartsUi.playing = false; dartsUi.down++; });
  } else { dartsUi.down++; barSound('dart', 0.9); }
}

export function dartsSync(v: DartsView | undefined, bar: BarMatchView, send: TableSend): void {
  dartsUi.v = v ?? null; dartsUi.bar = bar; dartsUi.send = send;
  arrivals(v?.darts ?? []);
  const left = v ? v.left[bar.you] : -1;
  // A fresh turn of yours: aim where the board's best for what you've left.
  if (v && bar.turn === bar.you && left !== dartsUi.for && !dartsUi.holding) { const t = target(left); dartsUi.aim = aimFor(t.n, t.mult); dartsUi.for = left; }
  start();
}

/** Before you step up: the board. */
export function dartsIdle(): void { dartsUi.v = null; dartsUi.bar = null; dartsUi.prev = null; dartsUi.queue = []; start(); }

export const myThrow = () => { const b = dartsUi.bar; return !!b && !!dartsUi.v && !b.waiting && !b.over && !b.busy && b.turn === b.you && dartsUi.v.darts.length < 3 && !dartsUi.v.bust; };
/** Where the dart would go if you let go now. */
function hand(): { x: number; y: number } {
  const a = dartsUi.aim ?? { x: 0, y: 0 }, t = performance.now() / 1000, s = sway();
  return { x: a.x + s * Math.sin(t * 1.7) * Math.cos(t * 0.6), y: a.y + s * Math.sin(t * 2.3 + 1) * 0.8 };
}
/** Throw (the button, Space): the first press starts the meter, the next lets go. */
export function throwDart(): void {
  if (!myThrow()) return;
  if (!dartsUi.meter) { dartsUi.meter = { at: performance.now() }; return; }
  letGo();
}
/** Let go: where your hand is, high or low by how far the meter was off its best. */
function letGo(): void {
  const power = meterNow();
  dartsUi.meter = null;
  if (!myThrow() || power < 0) return;
  const p = hand();
  dartsUi.send?.({ op: 'throw', n: Math.round(p.x), m: Math.round(p.y + (power - METER_BEST) * METER_MM) });
}

let running = false;
function start(): void { if (!running) { running = true; barSoundsReady(); requestAnimationFrame(frame); } }
function frame(): void {
  const c = document.querySelector<HTMLCanvasElement>('canvas.bar-canvas[data-bar="darts"]');
  if (!c) { running = false; dartsUi.holding = false; dartsUi.meter = null; dartsUi.prev = null; dartsUi.queue = []; return; }
  if (dartsUi.meter && !myThrow()) dartsUi.meter = null;
  if (!c.dataset.bound) bind(c);
  land(c);
  draw(c);
  requestAnimationFrame(frame);
}

function view(c: HTMLCanvasElement) {
  const dpr = window.devicePixelRatio || 1, cw = c.clientWidth * dpr, ch = c.clientHeight * dpr;
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  const s = Math.min(cw, ch - 44 * dpr) / (2 * BOARD + 30);
  return { s, ox: cw / 2, oy: ch / 2 + 20 * dpr, dpr };
}

function bind(c: HTMLCanvasElement): void {
  c.dataset.bound = '1';
  const at = (e: PointerEvent) => {
    const { s, ox, oy, dpr } = view(c), r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * dpr - ox) / s, y: -((e.clientY - r.top) * dpr - oy) / s };
  };
  // Right button held: aim. Left button held: the power meter runs; let go to throw.
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  c.addEventListener('pointerdown', (e) => {
    if (!myThrow()) return;
    if (e.button === 2) { dartsUi.holding = true; dartsUi.aim = at(e); c.setPointerCapture(e.pointerId); }
    else if (e.button === 0 && !dartsUi.meter) { dartsUi.meter = { at: performance.now() }; c.setPointerCapture(e.pointerId); }
  });
  c.addEventListener('pointermove', (e) => { if (dartsUi.holding) dartsUi.aim = at(e); });
  c.addEventListener('pointerup', (e) => {
    if (e.button === 2) dartsUi.holding = false;
    else if (e.button === 0 && dartsUi.meter) letGo();
  });
  c.addEventListener('pointercancel', () => { dartsUi.holding = false; dartsUi.meter = null; });
}

function draw(c: HTMLCanvasElement): void {
  const g = c.getContext('2d')!;
  const { s, ox, oy, dpr } = view(c);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.setTransform(s, 0, 0, s, ox, oy);
  drawFace(g);
  // This turn's darts (those that have landed: a big one's still in its replay).
  for (const [x, y] of landed()) dart(g, x, -y);
  // Your aim: where you're holding, and where it'd go now.
  if (myThrow() && dartsUi.aim) {
    const a = dartsUi.aim, h = hand();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.arc(a.x, -a.y, sway(), 0, Math.PI * 2); g.stroke();
    g.strokeStyle = dartsUi.holding ? '#ffd34f' : 'rgba(255,211,79,0.7)'; g.lineWidth = 2.2;
    g.beginPath(); g.arc(h.x, -h.y, 5, 0, Math.PI * 2); g.moveTo(h.x - 10, -h.y); g.lineTo(h.x + 10, -h.y); g.moveTo(h.x, -h.y - 10); g.lineTo(h.x, -h.y + 10); g.stroke();
  }
  // The scores along the top, what's happened under them.
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const b = dartsUi.bar, w = c.width / dpr;
  if (!b) return;
  g.textBaseline = 'top';
  [0, 1].forEach((i) => {
    const up = !b.waiting && !b.over && b.turn === i;
    g.textAlign = i ? 'right' : 'left';
    g.fillStyle = up ? '#ffd34f' : 'rgba(255,255,255,0.75)';
    g.font = '600 14px system-ui, sans-serif';
    g.fillText(`${up ? '● ' : ''}${b.names[i]}${b.wins[0] + b.wins[1] ? ` · ${b.wins[i]}` : ''}`, i ? w - 12 : 12, 8);
    if (dartsUi.v) { g.font = '700 22px system-ui, sans-serif'; g.fillText(String(dartsUi.v.left[i]), i ? w - 12 : 12, 26); }
  });
  g.textAlign = 'center'; g.font = '13px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.9)';
  const down = landed(), darts = down.map((d) => d[2]).join('  ');
  const all = dartsUi.v?.darts.length ?? 0;
  g.fillText(b.waiting ? 'Waiting for a challenger' : down.length < all ? darts : darts && all < 3 && !dartsUi.v!.bust ? darts : b.said, w / 2, 9);
  meter(g, w, c.height / dpr, b);
}

/** The power meter beside the board (its best band marked), and your darts level under it. */
function meter(g: CanvasRenderingContext2D, w: number, h: number, b: BarMatchView): void {
  const x = w - 34, top = h * 0.3, tall = h * 0.5, now = meterNow();
  if (myThrow()) {
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x - 2, top - 2, 16, tall + 4);
    g.fillStyle = 'rgba(120,220,120,0.35)'; g.fillRect(x, top + tall * (1 - METER_BEST - 0.05), 12, tall * 0.1);
    if (now >= 0) {
      const off = Math.abs(now - METER_BEST);
      g.fillStyle = off < 0.05 ? '#7ddc7d' : off < 0.15 ? '#ffd34f' : '#ff7a4f';
      g.fillRect(x, top + tall * (1 - now), 12, tall * now);
    }
  }
  const k = b.knack;
  if (!k) return;
  g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'top'; g.fillStyle = 'rgba(255,255,255,0.8)';
  g.fillText(`Darts ${k.level}${k.levels ? ` +${k.levels}` : ''}`, x + 6, top + tall + 10);
  if (k.gear) { g.font = '10px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,0.5)'; g.textAlign = 'right'; g.fillText(k.gear, w - 8, top + tall + 26); }
}

function dart(g: CanvasRenderingContext2D, x: number, y: number): void {
  g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(x + 3, y + 3, 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c0c4c8'; g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#2a6fb5'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 4, y + 4); g.lineTo(x + 16, y + 16); g.stroke();
}
