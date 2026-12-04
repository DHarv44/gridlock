// RIPTIDE's look (its rules: shared/arcade/shooter.ts): the bay at night scrolling past, piers down
// both sides, the gray patrol gunboat with its wake, the smugglers' red skiffs, green gunboats,
// helicopters with their rotors going and the rust-red barge, tracer and crates on the water.
import { HALF, SHOOTER_GEOM as K, type Foe, type ShooterState } from '../../shared/arcade/shooter';
import type { ArcadeLook } from './look';
import { scoreText, text } from './pixelFont';

function boat(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, hull: string, deck: string, down: boolean): void {
  // A hull with a pointed bow (facing up the screen for ours, down for theirs) and its wake.
  g.fillStyle = 'rgba(200,230,255,0.35)';
  if (down) g.fillRect(x - w / 2 + 1, y - h / 2 - 4, w - 2, 3); else g.fillRect(x - w / 2 + 1, y + h / 2 + 1, w - 2, 3);
  g.fillStyle = hull;
  g.fillRect(x - w / 2, y - h / 2 + 3, w, h - 6);
  const bow = down ? y + h / 2 - 3 : y - h / 2;
  g.fillRect(x - w / 2 + 2, bow, w - 4, 3);
  g.fillRect(x - 1, down ? bow + 3 : bow - 1, 2, 1);
  g.fillStyle = deck;
  g.fillRect(x - w / 2 + 2, y - 2, w - 4, 4);
}

function drawFoe(g: CanvasRenderingContext2D, f: Foe, t: number): void {
  const [hw, hh] = HALF[f.kind], x = Math.round(f.x), y = Math.round(f.y);
  if (f.kind === 0) boat(g, x, y, hw * 2, hh * 2, '#e0463a', '#ffd0a8', true);
  else if (f.kind === 1) {
    boat(g, x, y, hw * 2, hh * 2, '#3f7a4a', '#9fc39a', true);
    g.fillStyle = '#1d3a22'; g.fillRect(x - 3, y - 1, 6, 6); g.fillRect(x - 1, y + 5, 2, 4);
  } else if (f.kind === 2) {
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x - 6, y + 12, 12, 4);
    g.fillStyle = '#4b5a70'; g.fillRect(x - 6, y - 4, 12, 8); g.fillRect(x + (f.vx > 0 ? -14 : 6), y - 1, 8, 2);
    g.fillStyle = '#9ad4ff'; g.fillRect(x + (f.vx > 0 ? 2 : -6), y - 3, 4, 4);
    g.fillStyle = '#c8d2e0';
    if ((t >> 1) & 1) g.fillRect(x - 11, y - 6, 22, 1); else g.fillRect(x - 1, y - 11, 2, 11);
  } else {
    boat(g, x, y, hw * 2, hh * 2, '#8a3b22', '#b8653a', true);
    g.fillStyle = '#5a2614'; for (let i = -2; i <= 2; i++) g.fillRect(x + i * 12 - 4, y - 8, 8, 10);
    g.fillStyle = '#ffd23f'; g.fillRect(x - 1, y + 2, 2, 8);
    // Its hull left.
    g.fillStyle = '#2a0f08'; g.fillRect(x - hw, y - hh - 6, hw * 2, 3);
    g.fillStyle = '#ff6b35'; g.fillRect(x - hw, y - hh - 6, Math.round((hw * 2 * f.hp) / f.max), 3);
  }
}

export const SHOOTER_LOOK: ArcadeLook<ShooterState> = {
  draw(g, s, hi) {
    // The water, its swell lines scrolling down; the piers both sides.
    g.fillStyle = '#061a2a';
    g.fillRect(0, 0, K.W, K.H);
    const scroll = (s.t * 0.6) % 32;
    g.fillStyle = '#0c2a40';
    for (let y = -32; y < K.H; y += 32) for (let x = 0; x < K.W; x += 48) {
      const yy = Math.round(y + scroll + ((x / 48) % 2) * 16);
      g.fillRect(x + 8, yy, 14, 1); g.fillRect(x + 30, yy + 9, 9, 1);
    }
    const pier = (s.t * 0.6) % 64;
    for (let y = -64; y < K.H; y += 64) {
      const yy = Math.round(y + pier);
      g.fillStyle = '#2b2219'; g.fillRect(0, yy, 8, 40); g.fillRect(K.W - 8, yy + 30, 8, 40);
      g.fillStyle = '#4a3a28'; g.fillRect(0, yy, 8, 2); g.fillRect(K.W - 8, yy + 30, 8, 2);
    }
    for (const c of s.crates) {
      const x = Math.round(c.x) - 5, y = Math.round(c.y) - 5;
      g.fillStyle = '#7a5428'; g.fillRect(x, y, 10, 10);
      g.fillStyle = '#a87a40'; g.fillRect(x, y, 10, 1); g.fillRect(x, y + 4, 10, 1);
      text(g, c.gun ? 'G' : '$', x + 2, y + 2, c.gun ? '#ff6b35' : '#9dff9d');
    }
    for (const f of s.foes) drawFoe(g, f, s.t);
    // Ours: gray, a gun forward (two when it's taken a crate of them); blinking while it can't be hit.
    if (s.sunk <= 0 && !(s.safe > 0 && (s.t >> 2) & 1)) {
      boat(g, Math.round(s.x), Math.round(s.y), 14, 20, '#a9b4c4', '#e6ecf5', false);
      g.fillStyle = '#3a4456';
      for (const dx of s.guns === 2 ? [-5, 4] : [-1]) g.fillRect(Math.round(s.x) + dx, Math.round(s.y) - 11, 2, 5);
    }
    g.fillStyle = '#ffe66b';
    for (const b of s.shots) g.fillRect(Math.round(b.x) - 1, Math.round(b.y), 2, 6);
    g.fillStyle = '#ff7a3a';
    for (const b of s.bullets) g.fillRect(Math.round(b.x) - 1, Math.round(b.y) - 1, 3, 3);
    for (const b of s.booms) {
      const r = Math.round((b.big ? 22 : 10) * Math.min(1, b.t / 10));
      g.fillStyle = b.t < 8 ? '#fff3b0' : b.t < 18 ? '#ff9a3a' : 'rgba(120,60,30,0.6)';
      g.fillRect(Math.round(b.x) - r, Math.round(b.y) - r / 2, r * 2, r);
      g.fillRect(Math.round(b.x) - r / 2, Math.round(b.y) - r, r, r * 2);
    }
    text(g, `1UP ${scoreText(s.score)}`, 4, 3, '#ffffff');
    text(g, `HI ${scoreText(Math.max(hi, s.score))}`, K.W - 4, 3, '#29d3c4', 1, 'right');
    for (let i = 0; i < s.lives - 1; i++) { g.fillStyle = '#a9b4c4'; g.fillRect(4 + i * 10, K.H - 12, 6, 9); }
    text(g, `SMOKE ${s.smokes}`, K.W - 4, K.H - 10, '#9fb0c8', 1, 'right');
    if (s.gap > 0) text(g, (s.wave + 1) % 4 === 0 ? 'BARGE AHEAD' : `WAVE ${s.wave + 1}`, K.W / 2, 140, '#29d3c4', 2, 'center');
  },
};
