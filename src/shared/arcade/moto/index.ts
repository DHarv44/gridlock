// HOLESHOT, the arcade's motocross (its look: client/arcade/moto.ts; the bike: rider.ts; the
// tracks: track.ts). Side-on, four lanes of dirt, three computer riders on the track with you. Make
// the qualifying time and you go on to the next track; miss it and the game's over. Points for
// perfect landings and wheelie distance, the time under qualifying, and finishing first. After the
// fourth track they come round again, the times to beat a little tighter each time.
import { type ArcadeGame, rand, STEP } from '../types';
import { riderAI } from './ai';
import { crash, newRider, type Rider, stepRider } from './rider';
import { groundAt, trackOf, TRACKS, type Track } from './track';

/** The computer riders: how much turbo they dare and how far off their landings tend to be. */
const CPU = [{ skill: 0.5, bias: 0.12 }, { skill: 0.3, bias: -0.14 }, { skill: 0.7, bias: 0.08 }];
const GRID = 150, RESULT = 270;
export const PTS = { perfect: 100, wheelie10m: 10, finish: 1000, perTenthUnder: 20, first: 500 };

export interface MotoState {
  rng: number; t: number; track: number; loop: number;
  phase: 'grid' | 'race' | 'result'; timer: number; raceT: number;
  riders: Rider[]; score: number; over: boolean;
  /** The last race: the player's time (s), the time to beat, where they came, what it scored. */
  result: { time: number; qual: number; place: number; made: boolean; bonus: number } | null;
  /** Points just won, floating off the bike: what, and how long they've left. */
  pops: { text: string; t: number }[];
}

export const trackNow = (s: MotoState): Track => trackOf(TRACKS[s.track % TRACKS.length]);
export const qualNow = (s: MotoState) => Math.round(trackNow(s).qual * 0.95 ** s.loop * 10) / 10;

function grid(s: MotoState): void {
  // The computer riders take the other three gates in a shuffled order.
  const gates = [0, 2, 3];
  for (let i = 2; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [gates[i], gates[j]] = [gates[j], gates[i]]; }
  s.riders = [newRider(1, false, 0), newRider(gates[0], true, 1), newRider(gates[1], true, 2), newRider(gates[2], true, 3)];
  s.riders.forEach((r, i) => { r.x -= i === 0 ? 0 : (i % 2) * 1.5; });
  s.phase = 'grid'; s.timer = GRID; s.raceT = 0; s.pops = [];
}

const add = (s: MotoState, pts: number, text: string) => { s.score += pts; s.pops.push({ text, t: 1.2 }); };

/** Riders running into each other's back wheels, downed bikes and hay bales. */
function collide(s: MotoState, t: Track): void {
  for (const r of s.riders) {
    // Only a bike going somewhere runs into anything (not one just back on its wheels).
    if (r.stage !== 'ride' || r.done >= 0 || r.v < 2) continue;
    const onGround = r.y - groundAt(t, r.x) < 0.3;
    const bale = onGround && t.bales.find((b) => Math.abs(b.lane - r.lane) < 0.5 && Math.abs(b.x - r.x) < 0.6);
    // Over the bale goes the bike, and down on the far side of it.
    if (bale) { crash(r); r.x = bale.x + 0.9; continue; }
    for (const o of s.riders) {
      if (o === r || o.done >= 0 || Math.abs(o.lane - r.lane) > 0.6) continue;
      const dx = o.x - r.x;
      if (o.stage !== 'ride') { if (onGround && Math.abs(dx) < 0.9) { crash(r); break; } continue; }
      if (dx > 0 && dx < 1.5 && Math.abs(o.y - r.y) < 0.8 && r.v > o.v + 0.5) { crash(r); break; }
    }
  }
}

function finish(s: MotoState, failed: boolean): void {
  const me = s.riders[0], qual = qualNow(s), time = failed ? Infinity : me.done * STEP;
  const made = time <= qual;
  const place = 1 + s.riders.filter((r) => r.cpu && r.done >= 0 && r.done < me.done).length;
  let bonus = 0;
  if (made) bonus = PTS.finish + Math.floor((qual - time) * 10) * PTS.perTenthUnder + (place === 1 ? PTS.first : 0);
  s.score += bonus;
  s.result = { time, qual, place, made, bonus };
  s.phase = 'result'; s.timer = RESULT;
}

export const MOTO: ArcadeGame<MotoState> = {
  id: 'moto',
  name: 'HOLESHOT',
  genre: 'Motocross',
  colors: { main: '#ff8a1f', accent: '#1f6fff' },
  howTo: ['A: THROTTLE   B: TURBO, WATCH THE HEAT', 'STICK UP/DOWN: CHANGE LANE', 'STICK BACK/FORWARD: TILT THE BIKE', 'LAND ON THE ANGLE OF THE DIRT', 'PUDDLES COOL THE ENGINE'],
  w: 320, h: 200,
  maxPerSec: 400,
  seed: [['MOX', 40000], ['DRT', 30000], ['REV', 23000], ['BRP', 17000], ['KIK', 13000], ['LAP', 10000], ['MUD', 7500], ['FLY', 5000], ['WHO', 3000], ['RUT', 1500]],
  start(seed) {
    const s: MotoState = { rng: seed | 0, t: 0, track: 0, loop: 0, phase: 'grid', timer: GRID, raceT: 0, riders: [], score: 0, over: false, result: null, pops: [] };
    grid(s);
    return s;
  },
  step(s, input) {
    if (s.over) return;
    s.t++;
    for (const p of s.pops) p.t -= STEP;
    s.pops = s.pops.filter((p) => p.t > 0);
    if (s.phase === 'grid') { if (--s.timer <= 0) s.phase = 'race'; return; }
    if (s.phase === 'result') {
      if (--s.timer > 0) return;
      if (!s.result?.made) { s.over = true; return; }
      s.track++;
      if (s.track % TRACKS.length === 0) s.loop++;
      grid(s);
      return;
    }
    const t = trackNow(s), me = s.riders[0];
    s.raceT++;
    s.riders.forEach((r, i) => {
      if (r.done >= 0) return;
      const was = r.wheelies;
      stepRider(r, t, i === 0 ? input : riderAI(r, t, s.riders, CPU[i - 1].skill + Math.min(0.3, s.track * 0.05), CPU[i - 1].bias), STEP);
      if (i === 0) {
        if (r.landed === 'perfect') add(s, PTS.perfect, 'PERFECT');
        const tens = Math.floor(r.wheelies / 10) - Math.floor(was / 10);
        if (tens > 0) s.score += tens * PTS.wheelie10m;
      }
      if (r.x >= t.length - 10) r.done = s.raceT;
    });
    collide(s, t);
    if (me.done >= 0) finish(s, false);
    else if (s.raceT * STEP > qualNow(s) + 12) finish(s, true);
  },
  over: (s) => s.over,
  score: (s) => s.score,
  demo: (s) => (s.phase === 'race' ? riderAI(s.riders[0], trackNow(s), s.riders, 1, 0) : { x: 0, y: 0, a: false, b: false }),
};
