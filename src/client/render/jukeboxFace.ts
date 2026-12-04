// The lit touchscreen on a bar jukebox's cabinet (art/bar.py `jukebox`, role "jb_screen"): the same
// Home page its touchscreen box shows (hud/jukeboxScreen.ts, hud/jukebox/views.ts and jukebox.css),
// drawn onto the glass for the whole bar to see: the neon logo over the tabs; what's playing with its
// sleeve and record, how far through, and who picked it (or the bar's radio, if nobody has); what's
// up next; tonight's featured records. The screen is washed in the colours of what's on. Redrawn when
// the server says the box changed (game/jukeboxState.ts), and once a second while it's in view, for
// the progress bar and the clock.
import * as THREE from 'three';
import { jukeboxOf, onJukebox, type JukeboxState } from '../game/jukeboxState';
import { type Album, catalog, clock, featured } from '../hud/jukebox/catalog';
import { coverUrl } from '../hud/jukebox/covers';

const W = 640, H = 432;
const PINK = '#ff4fb0', AMBER = '#ffb35c';
const faces = new Map<number, { cv: HTMLCanvasElement; tex: THREE.CanvasTexture; seen: number }>();
const imgs = new Map<string, HTMLImageElement>();
let ticking = 0;

/** The screen texture for a jukebox (by its table spot id). */
export function jukeboxTexture(table: number): THREE.CanvasTexture {
  const had = faces.get(table);
  if (had) return had.tex;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  faces.set(table, { cv, tex, seen: 0 });
  redraw(table);
  if (!ticking) {
    onJukebox((t) => redraw(t));
    for (const f of ['20px "Monoton"', '20px "Bebas Neue"']) void document.fonts.load(f).then(() => { for (const t of faces.keys()) redraw(t); }, () => {});
    // Only the screens someone can see tick (the bar you're in), not every bar in town.
    ticking = window.setInterval(() => {
      const now = performance.now();
      for (const [t, f] of faces) if (now - f.seen < 2500) redraw(t);
    }, 1000);
  }
  return tex;
}

/** Its mesh was drawn this frame (render/gameTables.ts): keep it ticking. */
export function jukeboxSeen(table: number): void {
  const f = faces.get(table);
  if (f) f.seen = performance.now();
}

function redraw(table: number): void {
  const f = faces.get(table);
  if (!f) return;
  draw(f.cv.getContext('2d')!, jukeboxOf(table), table);
  f.tex.needsUpdate = true;
}

/** An album's sleeve, once it's drawn and loaded (null till then: the shimmer). */
function cover(al: Album | undefined): HTMLImageElement | null {
  if (!al) return null;
  const u = coverUrl(al.artist, al.title, al.st);
  if (!u) return null;
  let im = imgs.get(u);
  if (!im) { im = new Image(); im.src = u; imgs.set(u, im); }
  return im.complete && im.naturalWidth ? im : null;
}

function fit(g: CanvasRenderingContext2D, text: string, max: number): string {
  if (g.measureText(text).width <= max) return text;
  let s = text;
  while (s.length > 1 && g.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s}…`;
}

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string | CanvasGradient): void {
  g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
}

function sleeve(g: CanvasRenderingContext2D, al: Album | undefined, x: number, y: number, s: number, r: number): void {
  const im = cover(al);
  g.save(); g.beginPath(); g.roundRect(x, y, s, s, r); g.clip();
  if (im) g.drawImage(im, x, y, s, s);
  else { g.fillStyle = '#1c1925'; g.fillRect(x, y, s, s); }
  g.restore();
}

function draw(g: CanvasRenderingContext2D, box: JukeboxState, table: number): void {
  const c = catalog(), n = box.now, al = n ? c?.albumOf.get(n.k) : undefined;
  g.reset();
  g.fillStyle = '#0c0a12'; g.fillRect(0, 0, W, H);
  // The wash: the sleeve of what's on, blown up, blurred and dimmed behind everything.
  const wash = cover(al);
  if (wash) { g.save(); g.filter = 'blur(40px) saturate(1.35) brightness(0.3)'; g.drawImage(wash, -60, -60, W + 120, H + 120); g.restore(); }
  g.textBaseline = 'middle';
  // The top: the neon logo and the tabs, Home lit.
  g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(0, 0, W, 44);
  g.save(); g.font = '20px "Monoton", sans-serif'; g.fillStyle = '#ffe3b8'; g.shadowColor = '#ff7a1a'; g.shadowBlur = 12;
  g.fillText('Jukebox', 16, 23); g.restore();
  g.font = 'bold 11px sans-serif'; g.letterSpacing = '1px';
  let tx = 168;
  for (const [label, on] of [['HOME', true], ['GENRES', false], ['ARTISTS', false], ['UP NEXT', false]] as const) {
    g.fillStyle = on ? '#fff' : 'rgba(255,255,255,0.55)'; g.fillText(label, tx, 23);
    const w = g.measureText(label).width;
    if (on) { const u = g.createLinearGradient(tx, 0, tx + w, 0); u.addColorStop(0, AMBER); u.addColorStop(1, PINK); rr(g, tx, 41, w, 3, 1.5, u); }
    if (label === 'UP NEXT' && box.queue.length) badge(g, String(box.queue.length), tx + w + 6, 23);
    tx += w + 26;
  }
  g.letterSpacing = '0px';
  hero(g, box, al, c !== null);
  upNext(g, box);
  // Tonight's featured records.
  g.font = '18px "Bebas Neue", sans-serif'; g.fillStyle = '#fff'; g.letterSpacing = '1px';
  g.fillText('FEATURED TONIGHT', 16, 286); g.letterSpacing = '0px';
  const feat = c ? featured(c, table, 6) : [];
  for (let i = 0; i < 6; i++) {
    const x = 16 + i * 102, f = feat[i];
    sleeve(g, f, x, 300, 90, 5);
    if (!f) continue;
    g.fillStyle = '#fff'; g.font = 'bold 11px sans-serif'; g.fillText(fit(g, f.title, 90), x, 402);
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.font = '10px sans-serif'; g.fillText(fit(g, f.artist, 90), x, 417);
  }
}

function badge(g: CanvasRenderingContext2D, t: string, x: number, y: number): void {
  g.save(); g.font = 'bold 10px sans-serif'; g.letterSpacing = '0px';
  const w = Math.max(18, g.measureText(t).width + 10);
  rr(g, x, y - 8, w, 16, 8, PINK);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.fillText(t, x + w / 2, y + 0.5); g.restore();
}

/** What's playing, big: its sleeve with the record half out, the title, how far through. */
function hero(g: CanvasRenderingContext2D, box: JukeboxState, al: Album | undefined, ready: boolean): void {
  const n = box.now, x = 16, y = 56, w = 404, h = 210;
  rr(g, x, y, w, h, 14, 'rgba(255,255,255,0.045)');
  const s = 128, ax = x + 18, ay = y + (h - s) / 2;
  const ix = n ? ax + s + 46 : ax + s + 20, iw = x + w - 18 - ix;
  if (n) {
    // The record, out of its sleeve to the right.
    const cx = ax + s * 0.22 + s * 0.46, cy = ay + s * 0.04 + s * 0.46, r = s * 0.46;
    const groove = g.createRadialGradient(cx, cy, r * 0.18, cx, cy, r);
    for (let i = 0; i <= 10; i++) groove.addColorStop(i / 10, i % 2 ? '#222' : '#141414');
    g.fillStyle = groove; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#bf3b2f'; g.beginPath(); g.arc(cx, cy, r * 0.36, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#e8e2d6'; g.beginPath(); g.arc(cx, cy, r * 0.14, 0, Math.PI * 2); g.fill();
    g.save(); g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 18; g.shadowOffsetY = 8;
    rr(g, ax, ay, s, s, 6, '#1c1925'); g.restore();
    sleeve(g, al, ax, ay, s, 6);
  } else {
    const idle = g.createRadialGradient(ax + s / 2, ay + s * 0.4, 0, ax + s / 2, ay + s * 0.4, s * 0.7);
    idle.addColorStop(0, '#3a2440'); idle.addColorStop(1, '#120e18');
    rr(g, ax, ay, s, s, 6, idle);
    g.save(); g.font = '52px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#ffd2a0'; g.shadowColor = '#ff7a1a'; g.shadowBlur = 16;
    g.fillText('♪', ax + s / 2, ay + s / 2); g.restore();
  }
  // The eyebrow: the level meter bouncing while it plays.
  let ey = y + 50, ex = ix;
  if (n) {
    g.fillStyle = AMBER;
    for (let i = 0; i < 4; i++) { const bh = 4 + 6 * Math.abs(Math.sin(Date.now() / 300 + i * 1.7)); g.fillRect(ex + i * 4, ey + 5 - bh, 2.5, bh); }
    ex += 22;
  }
  g.fillStyle = AMBER; g.font = 'bold 10px sans-serif'; g.letterSpacing = '2px';
  g.fillText('NOW PLAYING', ex, ey); g.letterSpacing = '0px';
  g.fillStyle = '#fff'; g.font = '38px "Bebas Neue", sans-serif';
  g.fillText(fit(g, n ? n.title : "The bar's radio", iw), ix, ey + 32);
  g.font = '12px sans-serif'; g.fillStyle = 'rgba(255,255,255,0.7)';
  if (!n) {
    g.fillText(fit(g, "Nobody's picked anything. Put something on.", iw), ix, ey + 62);
    const b = g.createLinearGradient(0, ey + 80, 0, ey + 110); b.addColorStop(0, '#ffc874'); b.addColorStop(1, '#ff9838');
    rr(g, ix, ey + 80, 120, 30, 15, b);
    g.fillStyle = '#1c1006'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText(ready ? 'BROWSE MUSIC' : 'LOADING…', ix + 60, ey + 95.5); g.textAlign = 'left';
    return;
  }
  g.fillText(fit(g, `${n.artist ?? ''}${al ? ` · ${al.title}` : ''}`, iw), ix, ey + 62);
  // How far through, and who picked it.
  const t = Math.max(0, Math.min(n.dur, (Date.now() - n.start) / 1000));
  rr(g, ix, ey + 82, iw, 5, 2.5, 'rgba(255,255,255,0.13)');
  const p = g.createLinearGradient(ix, 0, ix + iw, 0); p.addColorStop(0, AMBER); p.addColorStop(1, PINK);
  g.save(); g.shadowColor = PINK; g.shadowBlur = 8; rr(g, ix, ey + 82, Math.max(5, iw * (t / Math.max(1, n.dur))), 5, 2.5, p); g.restore();
  g.font = '11px sans-serif'; g.fillStyle = 'rgba(255,255,255,0.55)';
  g.fillText(`${clock(t)} / ${clock(n.dur)}`, ix, ey + 102);
  g.textAlign = 'right'; g.fillText(fit(g, `Picked by ${n.by}`, iw * 0.55), ix + iw, ey + 102); g.textAlign = 'left';
}

/** The next four in the queue (or that it's empty). */
function upNext(g: CanvasRenderingContext2D, box: JukeboxState): void {
  const x = 432, y = 56, w = 192, h = 210, q = box.queue, c = catalog();
  rr(g, x, y, w, h, 14, 'rgba(0,0,0,0.3)');
  g.font = '18px "Bebas Neue", sans-serif'; g.fillStyle = '#fff'; g.letterSpacing = '1px';
  g.fillText('UP NEXT', x + 14, y + 22); g.letterSpacing = '0px';
  if (q.length) badge(g, String(q.length), x + 14 + 62, y + 22);
  if (!q.length) {
    g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,0.8)'; g.font = 'bold 13px sans-serif';
    g.fillText("Queue's empty", x + w / 2, y + 100);
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.font = '11px sans-serif'; g.fillText('Your song plays right away.', x + w / 2, y + 120);
    g.textAlign = 'left';
    return;
  }
  q.slice(0, 4).forEach((p, i) => {
    const ry = y + 42 + i * 38;
    if (i) { g.fillStyle = 'rgba(255,255,255,0.06)'; g.fillRect(x + 14, ry - 4, w - 28, 1); }
    g.fillStyle = 'rgba(255,255,255,0.4)'; g.font = '11px sans-serif'; g.textAlign = 'right';
    g.fillText(String(i + 1), x + 24, ry + 15); g.textAlign = 'left';
    sleeve(g, c?.albumOf.get(p.k), x + 30, ry, 30, 4);
    const tw = w - 30 - 30 - 8 - 54;
    g.fillStyle = '#fff'; g.font = 'bold 11px sans-serif'; g.fillText(fit(g, p.title, tw), x + 68, ry + 9);
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.font = '10px sans-serif'; g.fillText(fit(g, p.artist ?? '', tw), x + 68, ry + 23);
    g.textAlign = 'right'; g.fillStyle = 'rgba(255,255,255,0.45)';
    g.fillText(fit(g, p.by, 50), x + w - 14, ry + (p.next ? 24 : 15));
    g.textAlign = 'left';
    if (p.next) badge(g, 'NEXT', x + w - 14 - 34, ry + 8);
  });
  if (q.length > 4) { g.fillStyle = AMBER; g.font = 'bold 10px sans-serif'; g.fillText(`SEE ALL ${q.length}`, x + 14, y + h - 14); }
}
