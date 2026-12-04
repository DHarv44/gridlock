// MUDLINE's look on the cabinet (its rules: shared/arcade/racer/): the painted track with the tyre
// marks building up on it, the pickups bobbing, dust and spray, the trucks (lifted off their shadows
// in the air), MUDLINE's driver boxes along the top, the start lights, and the pit board between races.
import { PRIZE, type RacerState, you } from '../../../shared/arcade/racer';
import type { Race } from '../../../shared/arcade/racer/race';
import { TRACKS } from '../../../shared/arcade/racer/tracks';
import type { ArcadeLook } from '../look';
import { scoreText, text } from '../pixelFont';
import { trackArt } from './painter';
import { drawTruck, PAINTS } from './sprites';

const PLACE = ['1ST', '2ND', '3RD', '4TH'];

/** Each race's own copy of its track, so the tyre marks stay where they were laid. */
const ground = new WeakMap<Race, HTMLCanvasElement>();
function groundOf(race: Race): HTMLCanvasElement {
  let cv = ground.get(race);
  if (!cv) {
    const art = trackArt(race.track);
    cv = document.createElement('canvas');
    cv.width = art.width; cv.height = art.height;
    cv.getContext('2d')!.drawImage(art, 0, 0);
    ground.set(race, cv);
  }
  const m = race.marks;
  if (m.length) {
    const c = cv.getContext('2d')!;
    c.fillStyle = 'rgba(48,28,16,0.3)';
    for (let i = 0; i < m.length; i += 2) c.fillRect(m[i] | 0, m[i + 1] | 0, 1, 1);
    m.length = 0;
  }
  return cv;
}

function hud(g: CanvasRenderingContext2D, s: RacerState, hi: number): void {
  const race = s.race, W = race.track.w, H = race.track.h;
  const trucks = [...race.trucks].sort((a, b) => a.slot - b.slot), bw = 116;
  trucks.forEach((t, i) => {
    const x = 5 + i * (bw + 2);
    g.fillStyle = 'rgba(8,8,14,0.72)'; g.fillRect(x, 3, bw, 22);
    g.fillStyle = PAINTS[t.color].css; g.fillRect(x, 3, 3, 22);
    text(g, t.name, x + 7, 5, t.human ? '#ffffff' : '#9a9aa8');
    text(g, PLACE[t.pos], x + bw - 4, 5, t.pos === 0 ? '#ffd84a' : '#ffffff', 1, 'right');
    text(g, t.finished ? 'DONE' : `L${Math.max(1, Math.min(t.lap, race.laps))}/${race.laps}`, x + 7, 15, '#c8c8d4');
    text(g, `N${t.nitro}`, x + bw - 4, 15, '#58c8ff', 1, 'right');
  });
  g.fillStyle = 'rgba(8,8,14,0.72)'; g.fillRect(0, H - 11, W, 11);
  // Scores so far with this race's cash; on two players, the second's on the right where the high score goes.
  const now = (p: number) => s.score[p] + (s.stage === 'race' && !s.out[p] ? you(s, p).cash : 0);
  text(g, `1UP ${scoreText(now(0))}`, 5, H - 9, '#ffffff');
  text(g, race.track.def.name, W / 2, H - 9, '#c8c8d4', 1, 'center');
  if (s.players === 2) text(g, `2UP ${scoreText(now(1))}`, W - 5, H - 9, '#ffffff', 1, 'right');
  else text(g, `HI ${scoreText(Math.max(hi, now(0)))}`, W - 5, H - 9, '#f4cc30', 1, 'right');
  if (race.phase === 'countdown' || (race.phase === 'racing' && race.time < 0.9)) {
    const go = race.phase === 'racing', lit = race.lightsLit, cx = W / 2;
    g.fillStyle = '#14141c'; g.fillRect(cx - 34, 34, 68, 26);
    g.fillStyle = '#2a2a36'; g.fillRect(cx - 32, 36, 64, 22);
    for (let i = 0; i < 3; i++) {
      const on = go || i < lit;
      g.fillStyle = on ? (go ? '#40e060' : '#f03c30') : '#48303a'; g.fillRect(cx - 27 + i * 20, 40, 14, 14);
      if (on) { g.fillStyle = go ? '#c8ffd0' : '#ffb0a0'; g.fillRect(cx - 25 + i * 20, 42, 4, 4); }
    }
  }
}

/** Between races: where each player came, what it paid, what the crew fitted, what's next. */
function pitBoard(g: CanvasRenderingContext2D, s: RacerState): void {
  const W = s.race.track.w, two = s.players === 2;
  g.fillStyle = 'rgba(8,8,14,0.82)'; g.fillRect(W / 2 - 150, 64, 300, 132);
  g.fillStyle = '#f4cc30'; g.fillRect(W / 2 - 150, 64, 300, 2);
  if (!two) {
    const p = s.place[0];
    text(g, `${PLACE[p]} PLACE`, W / 2, 78, p === 0 ? '#ffd84a' : '#ffffff', 3, 'center');
    text(g, `PRIZE $${PRIZE[p]}   CASH $${s.paid[0] - PRIZE[p]}`, W / 2, 110, '#c8c8d4', 1, 'center');
    if (p === 3) text(g, 'LAST PLACE', W / 2, 136, '#ff5040', 2, 'center');
    else if (s.earned[0]) text(g, `CREW FITS ${s.earned[0]}`, W / 2, 128, '#58c8ff', 1, 'center');
  } else {
    text(g, 'RESULTS', W / 2, 76, '#ffffff', 2, 'center');
    for (let i = 0; i < 2; i++) {
      const p = s.place[i], y = 100 + i * 26;
      g.fillStyle = PAINTS[i].css; g.fillRect(W / 2 - 140, y, 3, 18);
      if (p < 0) { text(g, `${i + 1}UP  OUT`, W / 2 - 132, y + 1, '#9a9aa8'); continue; }
      text(g, `${i + 1}UP  ${PLACE[p]}  $${s.paid[i]}`, W / 2 - 132, y + 1, p === 0 ? '#ffd84a' : '#ffffff');
      text(g, p === 3 || s.out[i] ? 'OUT' : s.earned[i] ? `+ ${s.earned[i]}` : '', W / 2 - 132, y + 10, p === 3 || s.out[i] ? '#ff5040' : '#58c8ff');
    }
  }
  if (!s.out.every(Boolean)) text(g, `NEXT  ${TRACKS[(s.round + 1) % TRACKS.length].name}`, W / 2, 176, '#f4cc30', 1, 'center');
}

export const RACER_LOOK: ArcadeLook<RacerState> = {
  draw(g, s, hi) {
    const race = s.race;
    g.drawImage(groundOf(race), 0, 0);
    for (const p of race.pickups) {
      if (p.t < 3 && Math.floor(p.t * 8) % 2 === 0) continue;
      const nitro = p.type === 'nitro', x = Math.round(p.x), y = Math.round(p.y) - (Math.sin(race.time * 6 + p.x) > 0 ? 1 : 0);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x - 3, Math.round(p.y) + 3, 6, 2);
      g.fillStyle = '#101018'; g.fillRect(x - 4, y - 5, 8, 9);
      g.fillStyle = nitro ? '#38b8ff' : '#3cbc50'; g.fillRect(x - 3, y - 4, 6, 7);
      g.fillStyle = nitro ? '#ffffff' : '#f8e860'; g.fillRect(x - 2, y - 2, 4, 2);
    }
    for (const p of race.parts) {
      g.globalAlpha = Math.min(1, (p.life / p.max) * 1.6);
      g.fillStyle = p.color;
      g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    g.globalAlpha = 1;
    for (const t of [...race.trucks].sort((a, b) => a.y - b.y)) drawTruck(g, t.color, t.x, t.y, t.h, t.z * 1.6);
    hud(g, s, hi);
    if (s.stage === 'result') pitBoard(g, s);
  },
};
