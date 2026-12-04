// BRICKYARD's look (its rules: shared/arcade/bricks.ts): bricks in bands of colour down the wall,
// grey ones riveted, safes gold with a dial that cracks as they're hit, cash bags dropping, the
// paddle and ball, the score along the top.
import { BRICKS_GEOM as K, type BricksState } from '../../shared/arcade/bricks';
import type { ArcadeLook } from './look';
import { scoreText, text } from './pixelFont';

const ROW_COLORS = ['#ff4d6d', '#ff8c42', '#ffd23f', '#7ae582', '#3ec9f0', '#6c8cff', '#c77dff'];

export const BRICKS_LOOK: ArcadeLook<BricksState> = {
  draw(g, s, hi) {
    g.fillStyle = '#05060c';
    g.fillRect(0, 0, K.W, K.H);
    // The yard's back wall: faint courses of brick.
    g.fillStyle = '#0c1020';
    for (let y = 16; y < K.H; y += 8) for (let x = (y / 8) % 2 ? 0 : 8; x < K.W; x += 16) g.fillRect(x, y, 15, 7);
    // The frame: a top rail and two side posts.
    g.fillStyle = '#2a3350';
    g.fillRect(0, 14, K.W, 2);
    text(g, `1UP ${scoreText(s.score)}`, 4, 3, '#ffffff');
    text(g, `HI ${scoreText(Math.max(hi, s.score))}`, K.W - 4, 3, '#ffd23f', 1, 'right');
    for (const b of s.bricks) {
      if (b.hp <= 0) continue;
      if (b.kind === 2) {
        // A safe: gold, a dark dial, cracks as it's hit.
        g.fillStyle = '#c99a2e'; g.fillRect(b.x, b.y, K.BW, K.BH);
        g.fillStyle = '#ffe08a'; g.fillRect(b.x, b.y, K.BW, 1);
        g.fillStyle = '#3a2a08'; g.fillRect(b.x + 9, b.y + 2, 4, 5);
        if (b.hp < 3) { g.fillStyle = '#3a2a08'; g.fillRect(b.x + 3, b.y + 3, 1, 4); g.fillRect(b.x + 4, b.y + 5, 2, 1); }
        if (b.hp < 2) { g.fillRect(b.x + 16, b.y + 1, 1, 5); g.fillRect(b.x + 17, b.y + 5, 2, 1); }
      } else if (b.kind === 1) {
        g.fillStyle = b.hp > 1 ? '#9aa3b5' : '#6b7385'; g.fillRect(b.x, b.y, K.BW, K.BH);
        g.fillStyle = '#d7dce6'; g.fillRect(b.x, b.y, K.BW, 1);
        g.fillStyle = '#41485a'; g.fillRect(b.x + 2, b.y + 4, 1, 1); g.fillRect(b.x + K.BW - 3, b.y + 4, 1, 1);
      } else {
        const c = ROW_COLORS[b.row % ROW_COLORS.length];
        g.fillStyle = c; g.fillRect(b.x, b.y, K.BW, K.BH);
        g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(b.x, b.y, K.BW, 1);
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(b.x, b.y + K.BH - 1, K.BW, 1);
      }
    }
    // Cash bags.
    for (const bag of s.bags) {
      g.fillStyle = '#4caf50'; g.fillRect(bag.x - 4, bag.y - 3, 8, 7);
      g.fillStyle = '#2e7d32'; g.fillRect(bag.x - 2, bag.y - 5, 4, 2);
      text(g, '$', bag.x - 2, bag.y - 3, '#e8ffe8');
    }
    // The paddle, and the balls left beside the score.
    g.fillStyle = '#e6ecff'; g.fillRect(Math.round(s.px - K.PW / 2), K.PY, K.PW, K.PH);
    g.fillStyle = '#ff4d6d'; g.fillRect(Math.round(s.px - K.PW / 2), K.PY, 4, K.PH); g.fillRect(Math.round(s.px + K.PW / 2 - 4), K.PY, 4, K.PH);
    for (let i = 0; i < s.lives - 1; i++) { g.fillStyle = '#8890b0'; g.fillRect(4 + i * 14, K.H - 6, 10, 3); }
    if (s.wait > 0 && s.ball.y < 0) text(g, `WALL ${s.level}`, K.W / 2, 200, '#ffd23f', 2, 'center');
    else if (s.wait <= 0 && s.ball.y < K.H + 10) {
      g.fillStyle = '#ffffff';
      g.fillRect(Math.round(s.ball.x - K.BR), Math.round(s.ball.y - K.BR), K.BR * 2, K.BR * 2);
    }
  },
};
