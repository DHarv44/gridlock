// The dartboard on the table screen (hud/barTables.ts builds the rest), drawn on its own canvas every
// frame: the board face on, this turn's darts in it, the scores along the top. Your throw: press on the
// board where you want it and hold; your hand drifts round that spot (the ring shows where it'd go
// now); let go to throw. Throw (Space) lets fly at the aim you have (to start with, the board's best
// for your score). Millimetres, the bull at (0, 0), +y up the board (games/darts.ts).
import { BOARD, BULL, DOUBLE, ORDER, OUTER_BULL, TREBLE, aimFor, target } from '../../shared/games/darts';
import type { BarMatchView, DartsView } from '../../shared/protocol';
import type { TableSend } from './tableFelt';

export const DARTS_FELT = '<canvas class="bar-canvas" data-bar="darts"></canvas>';
/** How far your hand drifts as you hold the throw (mm). */
const SWAY = 15;

export const dartsUi = {
  aim: null as { x: number; y: number } | null, holding: false, stake: 0, again: false,
  v: null as DartsView | null, bar: null as BarMatchView | null, send: null as TableSend | null,
  /** The score the aim was picked for (a new turn picks again). */
  for: -1,
};

export function dartsSync(v: DartsView | undefined, bar: BarMatchView, send: TableSend): void {
  dartsUi.v = v ?? null; dartsUi.bar = bar; dartsUi.send = send;
  const left = v ? v.left[bar.you] : -1;
  // A fresh turn of yours: aim where the board's best for what you've left.
  if (v && bar.turn === bar.you && left !== dartsUi.for && !dartsUi.holding) { const t = target(left); dartsUi.aim = aimFor(t.n, t.mult); dartsUi.for = left; }
  start();
}

/** Before you step up: the board. */
export function dartsIdle(): void { dartsUi.v = null; dartsUi.bar = null; start(); }

export const myThrow = () => { const b = dartsUi.bar; return !!b && !!dartsUi.v && !b.waiting && !b.over && !b.busy && b.turn === b.you && dartsUi.v.darts.length < 3 && !dartsUi.v.bust; };
/** Where the dart would go if you let go now. */
function hand(): { x: number; y: number } {
  const a = dartsUi.aim ?? { x: 0, y: 0 }, t = performance.now() / 1000;
  return { x: a.x + SWAY * Math.sin(t * 1.7) * Math.cos(t * 0.6), y: a.y + SWAY * Math.sin(t * 2.3 + 1) * 0.8 };
}
export function throwDart(): void {
  if (!myThrow()) return;
  const p = hand();
  dartsUi.send?.({ op: 'throw', n: Math.round(p.x), m: Math.round(p.y) });
}

let running = false;
function start(): void { if (!running) { running = true; requestAnimationFrame(frame); } }
function frame(): void {
  const c = document.querySelector<HTMLCanvasElement>('canvas.bar-canvas[data-bar="darts"]');
  if (!c) { running = false; dartsUi.holding = false; return; }
  if (!c.dataset.bound) bind(c);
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
  c.addEventListener('pointerdown', (e) => { if (!myThrow()) return; dartsUi.holding = true; dartsUi.aim = at(e); c.setPointerCapture(e.pointerId); });
  c.addEventListener('pointermove', (e) => { if (dartsUi.holding) dartsUi.aim = at(e); });
  c.addEventListener('pointerup', () => { if (!dartsUi.holding) return; dartsUi.holding = false; throwDart(); });
  c.addEventListener('pointercancel', () => { dartsUi.holding = false; });
}

function draw(c: HTMLCanvasElement): void {
  const g = c.getContext('2d')!;
  const { s, ox, oy, dpr } = view(c);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.setTransform(s, 0, 0, s, ox, oy);
  // The board: black surround, the segments (y up: angles clockwise from the top), wires, numbers.
  g.fillStyle = '#111'; disc(g, BOARD);
  const step = Math.PI / 10;
  ORDER.forEach((n, k) => {
    const a0 = (k - 0.5) * step, a1 = (k + 0.5) * step, dark = k % 2 === 0;
    ring(g, OUTER_BULL, TREBLE[0], a0, a1, dark ? '#1a1a1a' : '#efe3c4');
    ring(g, TREBLE[0], TREBLE[1], a0, a1, dark ? '#c8261f' : '#1d7a3a');
    ring(g, TREBLE[1], DOUBLE[0], a0, a1, dark ? '#1a1a1a' : '#efe3c4');
    ring(g, DOUBLE[0], DOUBLE[1], a0, a1, dark ? '#c8261f' : '#1d7a3a');
    const r = (DOUBLE[1] + BOARD) / 2, a = k * step;
    g.fillStyle = '#f4f1e8'; g.font = '600 26px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(String(n), r * Math.sin(a), -r * Math.cos(a));
  });
  g.fillStyle = '#1d7a3a'; disc(g, OUTER_BULL);
  g.fillStyle = '#c8261f'; disc(g, BULL);
  g.strokeStyle = 'rgba(200,200,200,0.5)'; g.lineWidth = 0.8;
  for (const r of [OUTER_BULL, TREBLE[0], TREBLE[1], DOUBLE[0], DOUBLE[1]]) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); }
  // This turn's darts.
  for (const [x, y] of dartsUi.v?.darts ?? []) dart(g, x, -y);
  // Your aim: where you're holding, and where it'd go now.
  if (myThrow() && dartsUi.aim) {
    const a = dartsUi.aim, h = hand();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.arc(a.x, -a.y, SWAY, 0, Math.PI * 2); g.stroke();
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
  const darts = dartsUi.v?.darts.map((d) => d[2]).join('  ') ?? '';
  g.fillText(b.waiting ? 'Waiting for a challenger' : darts && dartsUi.v!.darts.length < 3 && !dartsUi.v!.bust ? darts : b.said, w / 2, 9);
}

function ring(g: CanvasRenderingContext2D, r0: number, r1: number, a0: number, a1: number, fill: string): void {
  // y down on the canvas: an angle clockwise from the top is (sin a, -cos a).
  const s0 = a0 - Math.PI / 2, s1 = a1 - Math.PI / 2;
  g.fillStyle = fill;
  g.beginPath(); g.arc(0, 0, r1, s0, s1); g.arc(0, 0, r0, s1, s0, true); g.closePath(); g.fill();
}
function disc(g: CanvasRenderingContext2D, r: number): void { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); }
function dart(g: CanvasRenderingContext2D, x: number, y: number): void {
  g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.arc(x + 3, y + 3, 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#c0c4c8'; g.beginPath(); g.arc(x, y, 3.5, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#2a6fb5'; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 4, y + 4); g.lineTo(x + 16, y + 16); g.stroke();
}
