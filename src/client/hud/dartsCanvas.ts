// The dartboard on the table screen (hud/barTables.ts builds the rest), drawn on its own canvas every
// frame: the board face on, this turn's darts in it, the scores along the top. Your throw: hold the
// right button and move to aim (your hand drifts round that spot, more and quicker the longer you
// hold it); still holding it, hold the left button and the power meter beside the board runs up and
// down; let go of the left to throw. Let go of the right and there's no aim and no throw. Too soft
// and it drops low, too hard and it flies high. Throw (Space), aiming, starts the meter, again lets go.
// How much your hand sways (and how settled and predictable its drift), how fast the meter runs: your
// darts knack (games/barSkill.ts). Whose throw it is: tagged, bannered, your board framed. Millimetres,
// the bull at (0, 0), +y up the board (games/darts.ts).
import { dartsCalm, dartsMeter, dartsSway, METER_BEST, METER_MM } from '../../shared/games/barSkill';
import { BOARD, aimFor } from '../../shared/games/darts';
import type { BarMatchView, DartsDart, DartsView } from '../../shared/protocol';
import { barSound, barSoundsReady } from './barSound';
import { DOORS_OUT } from './dartsCabinet3d';
import { chalkUp } from './dartsChalk';
import { drawSeatCards } from './seatCards';
import { bigCall, drawDarts3d, launchDart, pushedIn } from './dartsScene';
import type { TableSend } from './tableFelt';

export const DARTS_FELT = '<canvas class="bar-canvas" data-bar="darts"></canvas>';
/** How far your hand drifts (mm), how fast the meter runs: your knack, or a beginner's. */
const sway = () => (dartsUi.bar?.knack ? dartsSway(dartsUi.bar.knack) : 16);
const meterHz = () => (dartsUi.bar?.knack ? dartsMeter(dartsUi.bar.knack) : 0.75);
/** The power meter now (0..1, up and down from 0), or -1 while it isn't running. */
export function meterNow(): number {
  const m = dartsUi.meter;
  if (!m) return -1;
  const phase = (((performance.now() - m.at) / 1000) * meterHz()) % 1;
  return 1 - Math.abs(phase * 2 - 1);
}

export const dartsUi = {
  aim: null as { x: number; y: number } | null, holding: false, stake: 0, again: false,
  /** When the right button went down; your hand's drift so far (it runs quicker the longer you hold). */
  holdAt: 0, phase: 0, lastT: 0,
  /** The power meter running since then (the left button, or Throw, held). */
  meter: null as { at: number } | null,
  v: null as DartsView | null, bar: null as BarMatchView | null, send: null as TableSend | null,
  /** The turn the aim was picked for (a new turn picks again). */
  for: '',
  /** This turn's darts as last seen (null: not seen yet), how many have landed on the board here, the
   *  ones still to land (each with its thud, a big one replayed first), a replay running. */
  prev: null as DartsDart[] | null, down: 0, queue: [] as DartsDart[], playing: false,
  /** When you last let a dart go (it leaves your hand; the next is in it once that one's landed). */
  thrownAt: 0,
};

const landed = () => (dartsUi.v?.darts ?? []).slice(0, dartsUi.down);
const same = (a: DartsDart, b: DartsDart) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

/** New darts in the view: on from the ones before (or a fresh turn), queued to land. */
function arrivals(darts: DartsDart[]): void {
  const prev = dartsUi.prev;
  dartsUi.prev = darts;
  if (!prev) { dartsUi.down = darts.length; dartsUi.queue = []; return; }
  const more = prev.length <= darts.length && prev.every((d, i) => same(d, darts[i]));
  if (!more) { dartsUi.down = 0; dartsUi.queue = [...darts]; return; }
  dartsUi.queue.push(...darts.slice(prev.length));
}

/** The next dart down: it flies in and thuds (a big one, the game says which, with the camera
 *  pushing in on it: bigShot.ts). */
function land(): void {
  if (dartsUi.playing || !dartsUi.queue.length) return;
  const d = dartsUi.queue.shift()!;
  dartsUi.playing = true;
  const down = () => { dartsUi.playing = false; dartsUi.down++; };
  if (d[3]) launchDart(d[0], d[1], down, d[2], () => barSound('dart', 1));
  else launchDart(d[0], d[1], () => { down(); barSound('dart', 0.9); });
}

export function dartsSync(v: DartsView | undefined, bar: BarMatchView, send: TableSend): void {
  dartsUi.v = v ?? null; dartsUi.bar = bar; dartsUi.send = send;
  arrivals(v?.darts ?? []);
  // A fresh turn of yours: aim where the game says is best now.
  const key = v ? `${v.round}:${bar.turn}:${v.players.map((p) => p.score).join(',')}` : '';
  if (v && bar.turn === bar.you && !v.darts.length && key !== dartsUi.for && !dartsUi.holding) { dartsUi.aim = aimFor(v.aim[0], v.aim[1]); dartsUi.for = key; }
  start();
}

/** Before you step up: the board. */
export function dartsIdle(): void { dartsUi.v = null; dartsUi.bar = null; dartsUi.prev = null; dartsUi.queue = []; start(); }

export const myThrow = () => { const b = dartsUi.bar; return !!b && !!dartsUi.v && !b.waiting && !b.over && !b.busy && b.turn === b.you && dartsUi.v.darts.length < 3 && !dartsUi.v.bust; };
/** Seconds the right button's been held (0: not aiming). */
const heldFor = () => (dartsUi.holding ? (performance.now() - dartsUi.holdAt) / 1000 : 0);
/** How settled your hand is (your knack): a beginner's wanders, a good player's runs an even loop. */
const calm = () => (dartsUi.bar?.knack ? dartsCalm(dartsUi.bar.knack) : 0);
/** Holding the aim tires your arm: the drift widens (up to about double) and quickens (up to 1.6×)
 *  over the first several seconds, with a slight tremor creeping in; a settled hand tires less. */
const shaky = () => 1 + Math.min(0.9, heldFor() * 0.15) * (1 - calm() * 0.5);
const quick = () => (1 + Math.min(0.6, heldFor() * 0.1) * (1 - calm() * 0.5)) * (1 - calm() * 0.3);
/** Where the dart would go if you let go now: a jumble of drifts, settling with skill into one even
 *  figure-eight you can learn the rhythm of. */
function hand(): { x: number; y: number } {
  const a = dartsUi.aim ?? { x: 0, y: 0 }, p = dartsUi.phase, s = sway() * shaky(), k = calm();
  const tremor = sway() * 0.25 * Math.min(1, heldFor() / 8) * (1 - k * 0.8);
  const wx = Math.sin(p * 1.7) * Math.cos(p * 0.6), wy = Math.sin(p * 2.3 + 1) * 0.8;
  const ex = Math.sin(p * 1.2), ey = Math.sin(p * 2.4) * 0.5;
  return {
    x: a.x + s * ((1 - k) * wx + k * ex) + tremor * Math.sin(p * 7.3),
    y: a.y + s * ((1 - k) * wy + k * ey) + tremor * Math.cos(p * 6.1 + 2),
  };
}
/** Throw (the button, Space, with the right button held to aim): the first press starts the meter,
 *  the next lets go. */
export function throwDart(): void {
  if (!myThrow() || !dartsUi.holding) return;
  if (!dartsUi.meter) { dartsUi.meter = { at: performance.now() }; return; }
  letGo();
}
/** Let go: where your hand is, high or low by how far the meter was off its best. */
function letGo(): void {
  const power = meterNow();
  dartsUi.meter = null;
  if (!myThrow() || power < 0 || !dartsUi.holding) return;
  const p = hand();
  dartsUi.thrownAt = performance.now();
  dartsUi.send?.({ op: 'throw', n: Math.round(p.x), m: Math.round(p.y + (power - METER_BEST) * METER_MM) });
}

let running = false;
function start(): void { if (!running) { running = true; barSoundsReady(); requestAnimationFrame(frame); } }
function frame(): void {
  const c = document.querySelector<HTMLCanvasElement>('canvas.bar-canvas[data-bar="darts"]');
  if (!c) { running = false; dartsUi.holding = false; dartsUi.meter = null; dartsUi.prev = null; dartsUi.queue = []; dartsUi.playing = false; return; }
  if (dartsUi.meter && !myThrow()) dartsUi.meter = null;
  // Your hand's drift moves on, quicker the longer you've held the aim.
  const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0, now - (dartsUi.lastT || now)));
  dartsUi.lastT = now;
  dartsUi.phase += dt * quick();
  if (!c.dataset.bound) bind(c);
  land();
  draw(c);
  requestAnimationFrame(frame);
}

function view(c: HTMLCanvasElement) {
  const dpr = window.devicePixelRatio || 1, cw = c.clientWidth * dpr, ch = c.clientHeight * dpr;
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  // The players' cards and whose throw along the top; under them the board with the chalkboards
  // either side (all but their doors' outer edges).
  const top = 84 * dpr, wide = 2 * (DOORS_OUT - 0.025) * 1000;
  const s = Math.min(cw / wide, (ch - top - 8 * dpr) / (2 * BOARD + 30));
  return { s, ox: cw / 2, oy: top + (ch - top) / 2, dpr };
}

function bind(c: HTMLCanvasElement): void {
  c.dataset.bound = '1';
  const at = (e: PointerEvent) => {
    const { s, ox, oy, dpr } = view(c), r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * dpr - ox) / s, y: -((e.clientY - r.top) * dpr - oy) / s };
  };
  // Right button held: aim (let it go and the aim's gone, the throw with it). Left button held
  // while aiming: the power meter runs; let go to throw.
  // (A second button pressed or let go while one's down comes as a pointermove: follow the buttons held.)
  let was = 0;
  const follow = (e: PointerEvent) => {
    const now = e.buttons, left = !!(now & 1), right = !!(now & 2);
    if (!left && was & 1 && dartsUi.meter) letGo();
    if (!right && was & 2) { dartsUi.holding = false; dartsUi.meter = null; }
    if (right && !(was & 2) && myThrow()) { dartsUi.holding = true; dartsUi.holdAt = performance.now(); }
    if (left && !(was & 1) && dartsUi.holding && !dartsUi.meter && myThrow()) dartsUi.meter = { at: performance.now() };
    if (dartsUi.holding) dartsUi.aim = at(e);
    was = now;
  };
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  c.addEventListener('pointerdown', (e) => { c.setPointerCapture(e.pointerId); follow(e); });
  c.addEventListener('pointermove', follow);
  c.addEventListener('pointerup', follow);
  c.addEventListener('pointercancel', () => { was = 0; dartsUi.holding = false; dartsUi.meter = null; });
}

function draw(c: HTMLCanvasElement): void {
  const g = c.getContext('2d')!;
  const { s, ox, oy, dpr } = view(c);
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, c.width, c.height);
  g.setTransform(s, 0, 0, s, ox, oy);
  // The board, this turn's darts in it (those that have landed: a big one's still in its replay) and
  // the next in your hand are 3D, under this canvas (dartsScene.ts).
  const b = dartsUi.bar, mine = myThrow() && performance.now() - dartsUi.thrownAt > 700;
  const h = dartsUi.holding ? hand() : dartsUi.aim ?? { x: 0, y: 0 }, pull = Math.max(0, meterNow());
  // The chalkboards either side: the scores, and this throw's darts as they land (dartsChalk.ts).
  if (b) chalkUp(b, dartsUi.v, landed().map((d) => d[2]));
  drawDarts3d(c, { s, ox, oy }, landed().map(([x, y]) => [x, y]), b?.turn ?? 0, mine ? { ...h, pull } : null);
  // Your aim: where you're holding, and where it'd go now.
  if (myThrow() && dartsUi.aim && dartsUi.holding) {
    const a = dartsUi.aim, h = hand();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.2; g.beginPath(); g.arc(a.x, -a.y, sway() * shaky(), 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#ffd34f'; g.lineWidth = 2.2;
    g.beginPath(); g.arc(h.x, -h.y, 5, 0, Math.PI * 2); g.moveTo(h.x - 10, -h.y); g.lineTo(h.x + 10, -h.y); g.moveTo(h.x, -h.y - 10); g.lineTo(h.x, -h.y + 10); g.stroke();
  }
  // The players along the top (gone while the camera's in close), whose throw under them.
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const w = c.width / dpr;
  if (!b) return;
  g.globalAlpha = Math.max(0, 1 - pushedIn() * 3);
  if (g.globalAlpha > 0) {
    const mt = dartsUi.v?.match;
    drawSeatCards(g, w / 2, 6, w - 24, 46, b, b.names.map((_, i) => {
      const p = dartsUi.v?.players[i];
      // In a match: the sets and legs won, after their rating.
      const won = mt ? `${mt.sets ? `S ${mt.sets[i] ?? 0} · ` : ''}L ${mt.legs[i] ?? 0}` : '';
      const extra = won ? (gg: CanvasRenderingContext2D, x: number, y: number) => { gg.fillStyle = '#f6d86a'; gg.fillText(won, x, y); } : undefined;
      return { score: p?.score ?? '', colour: p?.out ? 'rgba(255,255,255,0.35)' : undefined, extra };
    }));
    turn(g, w, c.height / dpr, b);
  }
  g.globalAlpha = 1;
  // A big one's call, over the close-up.
  const call = bigCall();
  if (call) {
    const h = c.height / dpr;
    g.save(); g.translate(w / 2, h * 0.22); g.scale(call.pop, call.pop);
    g.globalAlpha = call.a; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 46px system-ui, sans-serif';
    g.shadowColor = 'rgba(0,0,0,0.75)'; g.shadowBlur = 18; g.fillStyle = '#ffd34f';
    g.fillText(call.text, 0, 0);
    g.restore();
  }
  meter(g, w, c.height / dpr, b);
}

/** Whose throw it is, plain to see: a banner under the top line (the thrower's row on the scoreboard
 *  tagged too), and the board framed in yellow while it's yours. */
function turn(g: CanvasRenderingContext2D, w: number, h: number, b: BarMatchView): void {
  const live = !b.waiting && !b.over, mine = live && b.turn === b.you;
  if (mine) { g.strokeStyle = 'rgba(255,211,79,0.85)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3); }
  g.textBaseline = 'top';
  if (!live) return;
  const thrown = Math.min(3, (dartsUi.v?.darts.length ?? 0) + 1);
  g.textAlign = 'center'; g.font = '700 17px system-ui, sans-serif';
  g.fillStyle = mine ? '#ffd34f' : 'rgba(255,255,255,0.85)';
  g.fillText(mine ? `Your throw · dart ${thrown} of 3` : `${b.names[b.turn]}'s throw`, w / 2, 58);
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
