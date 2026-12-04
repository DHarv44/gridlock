// The chalkboards either side of the dartboard (dartsCabinet3d.ts hangs them, on the inside of the
// cabinet's open doors): where the game's kept. The left one has the scores (dartsScore.ts: every
// player's, or cricket's marks grid); the right one, this turn: who's throwing, their three darts as
// they land, and what's just happened. Written in chalk on the boards' own surface (so the lamp lights
// it), only when something on them changes.
import * as THREE from 'three';
import type { BarMatchView, DartsView } from '../../shared/protocol';
import { speckle } from './tex3d';
import { drawScores } from './dartsScore';

/** Texture pixels across a board; the lettering's scale (a 13 px line is 13 × K texture pixels). */
const PX = 560, K = 3;
const HAND = '"Segoe Print", "Chalkboard SE", "Bradley Hand", "Comic Sans MS", cursive';
const CHALK = 'rgba(244,244,236,0.92)', YELLOW = '#f6d86a', DIM = 'rgba(244,244,236,0.55)';

interface Board { c: HTMLCanvasElement; bg: HTMLCanvasElement; t: THREE.CanvasTexture; ink: HTMLCanvasElement }
const boards: Board[] = [];
let shown = '';

/** The slate: near-black, clouded where chalk's been wiped off it. */
function slate(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.drawImage(speckle('#1f2321', 14, [1, 1]).image as HTMLCanvasElement, 0, 0, w, h);
  for (let k = 0; k < 40; k++) {
    const x = Math.random() * w, y = Math.random() * h, r = 30 + Math.random() * 110;
    const smear = g.createRadialGradient(x, y, 0, x, y, r);
    smear.addColorStop(0, `rgba(225,225,215,${0.03 + Math.random() * 0.05})`); smear.addColorStop(1, 'rgba(225,225,215,0)');
    g.fillStyle = smear; g.fillRect(0, 0, w, h);
  }
  return c;
}

/** A chalkboard's surface, `w` × `h` metres: its material (the cabinet hangs it). */
export function chalkboard(w: number, h: number): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = PX; c.height = Math.round((PX * h) / w);
  const ink = document.createElement('canvas');
  ink.width = c.width; ink.height = c.height;
  const bg = slate(c.width, c.height);
  c.getContext('2d')!.drawImage(bg, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  boards.push({ c, bg, t, ink });
  shown = '';
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 });
}

/** Writes on a board: `write` in screen-sized pixels from its top left, then made chalky. */
function chalk(b: Board, write: (g: CanvasRenderingContext2D, w: number) => void): void {
  const ig = b.ink.getContext('2d')!;
  ig.setTransform(1, 0, 0, 1, 0, 0);
  ig.clearRect(0, 0, b.ink.width, b.ink.height);
  // Down from the top a little; a margin either side.
  ig.setTransform(K, 0, 0, K, 0, b.ink.height * 0.12);
  write(ig, b.ink.width / K);
  // Chalk doesn't fill: the stick skips over the slate's grain.
  ig.setTransform(1, 0, 0, 1, 0, 0);
  ig.globalCompositeOperation = 'destination-out';
  ig.fillStyle = 'rgba(0,0,0,0.55)';
  for (let k = 0; k < 9000; k++) ig.fillRect(Math.random() * b.ink.width, Math.random() * b.ink.height, 1 + Math.random() * 1.5, 1);
  ig.globalCompositeOperation = 'source-over';
  const g = b.c.getContext('2d')!;
  g.drawImage(b.bg, 0, 0);
  g.drawImage(b.ink, 0, 0);
  b.t.needsUpdate = true;
}

/** Brings both boards up to date: the scores, and this turn's darts (those that have landed). */
export function chalkUp(b: BarMatchView, v: DartsView | null, darts: string[]): void {
  if (boards.length < 2) return;
  const key = JSON.stringify([b.names, b.turn, b.waiting, b.over, b.variant, b.practice, b.you, b.said, v?.players, v?.target, v?.round, v?.match, darts]);
  if (key === shown) return;
  shown = key;
  chalk(boards[0], (g, w) => drawScores(g, 14, 0, w - 28, b, v, HAND));
  chalk(boards[1], (g, w) => turnBoard(g, w, b, darts, v?.match?.leg ?? ''));
}

/** This turn (and which leg of the match): who's throwing, a line a dart (as they land), what's just
 *  happened. */
function turnBoard(g: CanvasRenderingContext2D, w: number, b: BarMatchView, darts: string[], leg: string): void {
  const x = 14, cw = w - 28, live = !b.waiting && !b.over;
  g.textBaseline = 'top'; g.textAlign = 'left';
  g.font = `700 13px ${HAND}`; g.fillStyle = DIM;
  g.fillText(live ? `${leg ? `${leg} · ` : ''}This throw` : b.over ? (leg ? 'Match over' : 'Game over') : 'Next up', x, 0, cw);
  if (live) {
    g.font = `700 15px ${HAND}`; g.fillStyle = b.turn === b.you ? YELLOW : CHALK;
    g.fillText(b.names[b.turn] ?? '', x, 22, cw);
    for (let k = 0; k < 3; k++) {
      g.font = `700 22px ${HAND}`; g.fillStyle = darts[k] ? CHALK : 'rgba(244,244,236,0.18)';
      g.fillText(`${k + 1}.`, x, 52 + k * 32);
      g.fillText(darts[k] ?? '—', x + 34, 52 + k * 32, cw - 34);
    }
  }
  // What's just happened, a few words a line.
  g.font = `12px ${HAND}`; g.fillStyle = DIM;
  let y = live ? 156 : 26, line = '';
  for (const word of (b.said || '').split(' ')) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > cw && line) { g.fillText(line, x, y); y += 17; line = word; } else line = next;
  }
  if (line) g.fillText(line, x, y);
}
