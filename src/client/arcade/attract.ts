// A cabinet's attract mode, the loop it runs while nobody's playing: its title with the instruction
// card and INSERT COIN, the game playing itself, then the high-score table, round and round. Drawn the
// same on the screen in the box (client/arcade/screen.ts) and on the cabinets standing in the room
// (render/arcadeFace.ts).
import type { ArcadeGame, ArcadeRow } from '../../shared/arcade/types';
import { STEP } from '../../shared/arcade/types';
import { ARCADE_LOOKS } from './index';
import { scoreText, text } from './pixelFont';

/** Seconds of each part of the loop: title, demo, scores. */
const PARTS: ['title' | 'demo' | 'scores', number][] = [['title', 6], ['demo', 16], ['scores', 7]];
const LOOP = PARTS.reduce((t, [, s]) => t + s, 0);

/** Which part of the loop it's on, `t` seconds in. */
export function attractPart(t: number): 'title' | 'demo' | 'scores' {
  let u = ((t % LOOP) + LOOP) % LOOP;
  for (const [p, s] of PARTS) { if (u < s) return p; u -= s; }
  return 'title';
}

/** The game playing itself: stepped in real time, started again when it's over. */
export class Demo {
  private s: unknown;
  private acc = 0;
  private seed: number;
  constructor(private game: ArcadeGame, seed: number) { this.seed = seed; this.s = game.start(seed); }
  advance(dt: number): void {
    this.acc = Math.min(this.acc + dt, 0.25);
    while (this.acc >= STEP) {
      this.acc -= STEP;
      if (this.game.over(this.s)) this.s = this.game.start(++this.seed);
      this.game.step(this.s, this.game.demo(this.s));
    }
  }
  draw(g: CanvasRenderingContext2D, hi: number): void { ARCADE_LOOKS[this.game.id]?.draw(g, this.s, hi); }
}

const blink = (t: number, hz = 1.5) => Math.floor(t * hz * 2) % 2 === 0;

/** The attract loop's picture at `t` seconds. `price`: what a play costs ("$1"). */
export function drawAttract(g: CanvasRenderingContext2D, game: ArcadeGame, demo: Demo, rows: ArcadeRow[], t: number, price: string): void {
  const part = attractPart(t), { w, h } = game;
  if (part === 'demo') {
    demo.draw(g, rows[0]?.s ?? 0);
    text(g, 'DEMO', 4, h - 10, '#8890b0');
    if (blink(t)) text(g, 'INSERT COIN', w / 2, h / 2 - 20, '#ffffff', 2, 'center');
    return;
  }
  g.fillStyle = '#05060c';
  g.fillRect(0, 0, w, h);
  if (part === 'title') drawTitle(g, game, t, price);
  else drawScores(g, game, rows, t);
}

function drawTitle(g: CanvasRenderingContext2D, game: ArcadeGame, t: number, price: string): void {
  const { w, h } = game, { main, accent } = game.colors;
  // The name big, with a drop shadow in the accent colour, a band under it.
  const scale = game.name.length > 9 ? 3 : 4;
  text(g, game.name, w / 2 + 2, 52, accent, scale, 'center');
  text(g, game.name, w / 2, 50, main, scale, 'center');
  g.fillStyle = main;
  g.fillRect(24, 50 + 7 * scale + 8, w - 48, 2);
  text(g, game.genre.toUpperCase(), w / 2, 50 + 7 * scale + 16, '#8890b0', 1, 'center');
  // The instruction card.
  const y0 = h / 2 + 6;
  g.strokeStyle = '#2a3350';
  g.strokeRect(14.5, y0 - 10.5, w - 29, game.howTo.length * 12 + 14);
  game.howTo.forEach((l, i) => text(g, l, w / 2, y0 + i * 12, '#c8d0ec', 1, 'center'));
  if (blink(t)) text(g, 'INSERT COIN', w / 2, h - 58, '#ffffff', 2, 'center');
  text(g, `${price} A PLAY`, w / 2, h - 30, accent, 1, 'center');
  const most = game.players ?? 1;
  text(g, most === 2 ? '1 OR 2 PLAYERS' : most > 2 ? `1 TO ${most} PLAYERS` : '1 PLAYER', w / 2, h - 18, '#8890b0', 1, 'center');
}

function drawScores(g: CanvasRenderingContext2D, game: ArcadeGame, rows: ArcadeRow[], t: number): void {
  const { w, h } = game, { main, accent } = game.colors;
  // Ten lines down the screen, closer together on a wide one.
  const gap = Math.min(22, (h - 70) / 10);
  text(g, 'HIGH SCORES', w / 2, 24, main, 2, 'center');
  const colors = [accent, '#ffffff', '#ffffff', '#c8d0ec', '#c8d0ec', '#8890b0', '#8890b0', '#8890b0', '#8890b0', '#8890b0'];
  rows.slice(0, 10).forEach((r, i) => {
    const y = Math.round(58 + i * gap);
    // The top line flashes.
    if (i === 0 && !blink(t, 3)) return;
    const c = colors[i] ?? '#8890b0';
    text(g, `${i + 1}`.padStart(2, ' '), 34, y, c, 1, 'right');
    text(g, r.n, 54, y, c, 2);
    text(g, scoreText(r.s), w - 24, y, c, 2, 'right');
  });
}
