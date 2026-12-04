// The lit touchscreen on a bar jukebox's cabinet (art/bar.py `jukebox`, role "jb_screen"): what it's
// playing, the time left and how many are queued, else an idle "pick a song" card. Redrawn when the
// server says the box changed (game/jukeboxState.ts).
import * as THREE from 'three';
import { jukeboxOf, onJukebox, type JukeboxState } from '../game/jukeboxState';

const W = 256, H = 192;
const faces = new Map<number, { cv: HTMLCanvasElement; tex: THREE.CanvasTexture }>();
let listening = false;

/** The screen texture for a jukebox (by its table spot id). */
export function jukeboxTexture(table: number): THREE.CanvasTexture {
  const had = faces.get(table);
  if (had) return had.tex;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  faces.set(table, { cv, tex });
  draw(cv, jukeboxOf(table));
  if (!listening) {
    listening = true;
    onJukebox((t, s) => { const f = faces.get(t); if (f) { draw(f.cv, s); f.tex.needsUpdate = true; } });
  }
  return tex;
}

function fit(g: CanvasRenderingContext2D, text: string, max: number): string {
  if (g.measureText(text).width <= max) return text;
  let s = text;
  while (s.length > 1 && g.measureText(`${s}…`).width > max) s = s.slice(0, -1);
  return `${s}…`;
}

function draw(cv: HTMLCanvasElement, s: JukeboxState): void {
  const g = cv.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#24183a'); bg.addColorStop(1, '#0c0a14');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.textBaseline = 'top';
  g.fillStyle = '#ffb35c';
  g.font = 'bold 13px sans-serif';
  g.fillText(s.now ? 'NOW PLAYING' : 'JUKEBOX', 14, 14);
  if (s.now) {
    g.fillStyle = '#ffffff'; g.font = 'bold 24px sans-serif';
    g.fillText(fit(g, s.now.title, W - 28), 14, 40);
    g.fillStyle = '#c6bdd8'; g.font = '17px sans-serif';
    g.fillText(fit(g, s.now.artist ?? '', W - 28), 14, 72);
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(14, 108, W - 28, 2);
  } else {
    g.fillStyle = '#ffffff'; g.font = 'bold 26px sans-serif';
    g.fillText('Pick a song', 14, 48);
  }
  if (s.queue.length) {
    g.fillStyle = '#5cdcff'; g.font = 'bold 15px sans-serif';
    g.fillText(`${s.queue.length} up next`, 14, H - 34);
  }
}
