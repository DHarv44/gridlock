// HOLESHOT's look (its rules: shared/arcade/moto): side-on, the grandstand and its flags behind,
// six lanes of dirt stacked back to front so the near lanes' jumps stand in front of the far ones,
// the bikes leaning to their angle, a rider thrown off and running back, the heat gauge below. Each
// machine at the cabinet follows its own player's bike.
import { type MotoState, qualNow, riderOf, trackNow } from '../../shared/arcade/moto';
import type { Rider } from '../../shared/arcade/moto/rider';
import { groundAt, LANES, type Track } from '../../shared/arcade/moto/track';
import { STEP } from '../../shared/arcade/types';
import type { ArcadeLook } from './look';
import { scoreText, text } from './pixelFont';

const W = 320, H = 200, PX = 8, PY = 7, ME_X = 96, LANE0 = 110, LANE_H = 10;
/** Each track's light: sky top and bottom, dirt, its lit edge, the crowd. */
const SKIES = [
  ['#5f9fd8', '#cfe6f2', '#9a6a3c', '#c79a62', '#3a4a5c'],
  ['#7ab2c8', '#e2efe6', '#7d5a36', '#a8845a', '#36505a'],
  ['#e07a3a', '#f6d28a', '#8f5a32', '#c8874e', '#4a3040'],
  ['#0c1430', '#2a3768', '#5a4636', '#8a7050', '#1a1e30'],
];
/** The players' colors by seat, then the computer riders' after them. */
const TINTS = ['#ff8a1f', '#1f6fff', '#2fbf5a', '#e03a4a', '#f4d03a', '#b05ad8', '#e8e8e8', '#8a8f96', '#7a5432'];
const SEAT_ROWS = 6;

const laneY = (l: number) => LANE0 + l * LANE_H;

function bike(g: CanvasRenderingContext2D, r: Rider, x: number, y: number, t: number): void {
  const c = TINTS[r.tint % TINTS.length];
  g.save();
  g.translate(x, y);
  // Down: the bike on its side; up: leaning to its pitch (nose up is a turn counterclockwise on screen).
  g.rotate(r.stage === 'ride' ? -r.pitch : -0.15);
  if (r.stage !== 'ride') g.scale(1, 0.5);
  g.fillStyle = '#16181c';
  g.fillRect(-9, -5, 6, 6); g.fillRect(4, -5, 6, 6);
  g.fillStyle = '#8a8f96'; g.fillRect(-7, -3, 2, 2); g.fillRect(6, -3, 2, 2);
  g.fillStyle = c; g.fillRect(-5, -8, 10, 4); g.fillRect(4, -10, 2, 6);
  g.fillStyle = '#e8e8e8'; g.fillRect(-2, -9, 5, 2);
  if (r.stage === 'ride') {
    // The rider standing on the pegs, leaning with the bike.
    g.fillStyle = '#2b2d33'; g.fillRect(-2, -14, 3, 6);
    g.fillStyle = c; g.fillRect(-1, -19, 5, 6);
    g.fillStyle = '#f4f1e8'; g.fillRect(0, -23, 5, 4);
    g.fillStyle = '#1b1d22'; g.fillRect(3, -22, 2, 2);
  }
  g.restore();
  if (r.stage === 'ride' && r.heat > 0.8 && (t >> 2) & 1) { g.fillStyle = 'rgba(220,220,220,0.6)'; g.fillRect(x - 12, y - 10, 3, 3); }
}

function body(g: CanvasRenderingContext2D, r: Rider, x: number, y: number, t: number): void {
  const c = TINTS[r.tint % TINTS.length];
  if (r.stage === 'tumble') {
    const a = (t * 0.5) % (Math.PI * 2);
    g.save(); g.translate(x, y - 6); g.rotate(a);
    g.fillStyle = c; g.fillRect(-3, -3, 6, 6); g.fillStyle = '#f4f1e8'; g.fillRect(-2, -7, 4, 4);
    g.restore();
    return;
  }
  // Running back to the bike, legs going.
  const step = (t >> 3) & 1;
  g.fillStyle = '#2b2d33'; g.fillRect(x - 2 + step, y - 5, 2, 5); g.fillRect(x + 1 - step, y - 5, 2, 5);
  g.fillStyle = c; g.fillRect(x - 2, y - 11, 5, 6);
  g.fillStyle = '#f4f1e8'; g.fillRect(x - 2, y - 15, 5, 4);
}

function lane(g: CanvasRenderingContext2D, s: MotoState, k: Track, l: number, cam: number, sky: string[]): void {
  const base = laneY(l), wx = (px: number) => cam + (px - ME_X) / PX;
  for (let px = 0; px < W; px += 2) {
    const x = wx(px), top = Math.round(base - groundAt(k, x) * PY), slope = groundAt(k, x + 0.2) - groundAt(k, x - 0.2);
    g.fillStyle = sky[2]; g.fillRect(px, top, 2, base + LANE_H - top);
    // Faces going up catch the light, the backs of the jumps are in shade.
    if (Math.abs(slope) > 0.02) { g.fillStyle = slope > 0 ? 'rgba(255,230,190,0.18)' : 'rgba(0,0,0,0.22)'; g.fillRect(px, top, 2, base - top); }
    g.fillStyle = sky[3]; g.fillRect(px, top, 2, 2);
  }
  // Ruts down the lane, its mud and puddles, the bales, the finish.
  g.fillStyle = 'rgba(0,0,0,0.15)';
  for (let px = -(Math.floor(cam * PX) % 24); px < W; px += 24) g.fillRect(px, base + 6, 12, 1);
  for (const p of k.patches) {
    if (p.lane !== l) continue;
    const a = Math.round(ME_X + (p.x - cam) * PX), b = Math.round(ME_X + (p.x + p.len - cam) * PX);
    if (b < 0 || a > W) continue;
    g.fillStyle = p.kind === 'mud' ? '#4a3220' : '#5aa0d8'; g.fillRect(a, base + 1, b - a, LANE_H - 3);
  }
  for (const b of k.bales) {
    if (b.lane !== l) continue;
    const x = Math.round(ME_X + (b.x - cam) * PX);
    if (x < -10 || x > W + 10) continue;
    g.fillStyle = '#d8b44a'; g.fillRect(x - 5, base - 6, 10, 9);
    g.fillStyle = '#a8842a'; g.fillRect(x - 5, base - 3, 10, 1); g.fillRect(x - 5, base, 10, 1);
  }
  const fx = Math.round(ME_X + (k.length - 10 - cam) * PX);
  if (fx > -8 && fx < W) for (let y = 0; y < LANE_H; y += 3) { g.fillStyle = (y / 3) & 1 ? '#f4f1e8' : '#16181c'; g.fillRect(fx, base + y - 2, 3, 3); g.fillStyle = (y / 3) & 1 ? '#16181c' : '#f4f1e8'; g.fillRect(fx + 3, base + y - 2, 3, 3); }
  for (const r of s.riders) {
    if (Math.round(r.lane) !== l) continue;
    const x = ME_X + (r.x - cam) * PX, y = laneY(r.lane) + 2 - r.y * PY;
    if (x < -20 || x > W + 20) continue;
    bike(g, r, Math.round(x), Math.round(y), s.t);
    if (r.stage === 'tumble' || r.stage === 'run') body(g, r, Math.round(ME_X + (r.bx - cam) * PX), Math.round(laneY(r.lane) + 2 - r.by * PY), s.t);
  }
}

/** The bike a machine follows: its own player's, or once they're out, the player still in front. */
function followed(s: MotoState, seat: number): Rider {
  const mine = riderOf(s, seat);
  if (mine) return mine;
  const lead = (rs: Rider[]) => rs.reduce((a, b) => (b.x > a.x ? b : a));
  const players = s.riders.filter((r) => r.seat >= 0);
  return lead(players.length ? players : s.riders);
}

/** After the flag: the time to beat, and each player's time, place and bonus (yours brighter). */
function results(g: CanvasRenderingContext2D, s: MotoState, seat: number): void {
  const qual = qualNow(s), field = s.riders.length;
  if (s.seats === 1) {
    const r = s.result[0];
    if (!r) return;
    g.fillStyle = 'rgba(10,12,16,0.85)'; g.fillRect(70, 20, W - 140, 74);
    text(g, r.made ? 'QUALIFIED' : 'DID NOT QUALIFY', W / 2, 28, r.made ? '#3aff6a' : '#ff6b5a', 1, 'center');
    text(g, `TIME ${Number.isFinite(r.time) ? r.time.toFixed(1) : '--.-'}  TO BEAT ${qual.toFixed(1)}`, W / 2, 44, '#f4f1e8', 1, 'center');
    text(g, `PLACE ${r.place} OF ${field}`, W / 2, 58, '#f4f1e8', 1, 'center');
    if (r.made) text(g, `BONUS ${r.bonus}`, W / 2, 74, '#ffe66b', 1, 'center');
    return;
  }
  g.fillStyle = 'rgba(10,12,16,0.85)'; g.fillRect(40, 16, W - 80, 30 + SEAT_ROWS * 12);
  text(g, `TO BEAT ${qual.toFixed(1)}`, W / 2, 22, '#ffe66b', 1, 'center');
  for (let i = 0; i < s.seats; i++) {
    const r = s.result[i], y = 38 + i * 12, mine = i === seat;
    g.fillStyle = TINTS[i]; g.fillRect(48, y - 1, 3, 9);
    text(g, `${i + 1}UP`, 56, y, mine ? '#ffe66b' : '#f4f1e8');
    // A line for each player who raced this time; the ones already out just say so.
    if (!r || (s.out[i] && !riderOf(s, i))) { text(g, 'OUT', W - 48, y, '#8a8f96', 1, 'right'); continue; }
    text(g, `${Number.isFinite(r.time) ? r.time.toFixed(1) : '--.-'}  P${r.place}`, 96, y, mine ? '#ffffff' : '#c8c8d4');
    text(g, r.made ? `+${r.bonus}` : 'OUT', W - 48, y, r.made ? '#3aff6a' : '#ff6b5a', 1, 'right');
  }
}

export const MOTO_LOOK: ArcadeLook<MotoState> = {
  draw(g, s, hi, seat = 0) {
    const k = trackNow(s), me = followed(s, seat), sky = SKIES[s.track % SKIES.length], cam = me.x;
    const you = Math.min(seat, s.seats - 1), score = s.score[you] ?? 0;
    const grad = g.createLinearGradient(0, 0, 0, 90);
    grad.addColorStop(0, sky[0]); grad.addColorStop(1, sky[1]);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    // The grandstand, the crowd in it, the flags along the top: all scrolling slower than the dirt.
    const far = Math.floor(cam * PX * 0.5);
    g.fillStyle = sky[4]; g.fillRect(0, 52, W, 46);
    for (let px = -(far % 6); px < W; px += 6) for (let row = 0; row < 4; row++) {
      g.fillStyle = TINTS[(Math.floor((px + far) / 6) + row * 3) % SEAT_ROWS] + (row % 2 ? 'aa' : '66');
      g.fillRect(px + (row & 1) * 3, 58 + row * 9, 3, 4);
    }
    g.fillStyle = '#2a2d33'; g.fillRect(0, 50, W, 3);
    for (let px = -(far % 40); px < W; px += 40) { g.fillStyle = '#e8e8e8'; g.fillRect(px, 38, 1, 13); g.fillStyle = TINTS[Math.floor((px + far) / 40) % SEAT_ROWS]; g.fillRect(px + 1, 38, 8, 5); }
    g.fillStyle = sky[2]; g.fillRect(0, 98, W, 14);
    for (let l = 0; l < LANES; l++) lane(g, s, k, l, cam, sky);
    // The infield in front of the near lane, and its fence.
    g.fillStyle = '#4f6b3a'; g.fillRect(0, laneY(LANES), W, H - laneY(LANES));
    g.fillStyle = '#e8e8e8'; g.fillRect(0, laneY(LANES) + 1, W, 1);
    for (let px = -(Math.floor(cam * PX) % 16); px < W; px += 16) g.fillRect(px, laneY(LANES) + 1, 1, 6);
    for (const p of s.pops) if (p.seat === me.seat) text(g, p.text, ME_X, Math.round(laneY(me.lane) - me.y * PY - 34 - (1.2 - p.t) * 12), '#ffe66b', 1, 'center');
    // The score line, the clock against the time to beat, the heat gauge.
    g.fillStyle = 'rgba(10,12,16,0.8)'; g.fillRect(0, 0, W, 11); g.fillRect(0, H - 14, W, 14);
    g.fillStyle = TINTS[you]; g.fillRect(0, 0, 2, 11);
    text(g, `${you + 1}UP ${scoreText(score)}`, 4, 3, '#ffffff');
    text(g, k.name, W / 2, 3, '#ffe66b', 1, 'center');
    text(g, `HI ${scoreText(Math.max(hi, score))}`, W - 4, 3, '#29d3c4', 1, 'right');
    const time = s.raceT * STEP, qual = qualNow(s);
    text(g, `${time.toFixed(1)} / ${qual.toFixed(1)}`, 4, H - 10, time > qual ? '#ff6b5a' : '#f4f1e8');
    text(g, 'HEAT', 150, H - 10, '#9fb0c8');
    g.fillStyle = '#2a2d33'; g.fillRect(178, H - 11, 100, 7);
    g.fillStyle = me.stall > 0 ? ((s.t >> 3) & 1 ? '#ff3a2a' : '#5a1a14') : me.heat > 0.75 ? '#ff6b35' : '#e9b44c';
    g.fillRect(178, H - 11, Math.round(me.heat * 100), 7);
    g.fillStyle = '#ff3a2a'; g.fillRect(253, H - 12, 1, 9);
    if (me.stall > 0) text(g, 'OVERHEAT', W - 4, H - 10, '#ff6b5a', 1, 'right');
    if (s.phase === 'grid') {
      text(g, k.name, W / 2, 24, '#ffffff', 2, 'center');
      text(g, `QUALIFY IN ${qual.toFixed(1)}`, W / 2, 44, '#ffe66b', 1, 'center');
      const lit = Math.min(3, Math.floor((150 - s.timer) / 40));
      for (let i = 0; i < 3; i++) { g.fillStyle = i < lit ? (lit === 3 ? '#3aff6a' : '#ff3a2a') : '#3a1a1a'; g.fillRect(W / 2 - 22 + i * 16, 56, 12, 12); }
    }
    if (s.phase === 'result') results(g, s, you);
  },
};
