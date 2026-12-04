// HOLESHOT, the arcade's motocross (its look: client/arcade/moto.ts; the bike: rider.ts; the
// tracks: track.ts). Side-on, six lanes of dirt, up to six players at the cabinet, a lane each, with
// computer riders making the field up to four. Make the qualifying time and you go on to the next
// track; miss it and you're out, and the game's over when every player is. Points for perfect
// landings and wheelie distance, the time under qualifying, and beating the rest of the field. After
// the fourth track they come round again, the times to beat a little tighter each time.
import { type ArcadeGame, MAX_SEATS, type PadIn, rand, STEP } from '../types';
import { riderAI } from './ai';
import { crash, newRider, type Rider, stepRider } from './rider';
import { groundAt, LANES, trackOf, TRACKS, type Track } from './track';

/** The computer riders: how much turbo they dare and how far off their landings tend to be. */
const CPU = [{ skill: 0.5, bias: 0.12 }, { skill: 0.3, bias: -0.14 }, { skill: 0.7, bias: 0.08 }];
/** A player who's walked away: their bike rides itself until the flag. */
const AWAY = { skill: 0.6, bias: 0 };
const FIELD = 4, GRID = 150, RESULT = 270;
export const PTS = { perfect: 100, wheelie10m: 10, finish: 1000, perTenthUnder: 20, first: 500 };

/** A player's last race: their time (s; Infinity for none), where they came, made the time, what it scored. */
export interface Result { time: number; place: number; made: boolean; bonus: number }
export interface MotoState {
  rng: number; t: number; track: number; loop: number;
  phase: 'grid' | 'race' | 'result'; timer: number; raceT: number;
  /** How many players; each one's score, out of the game, gone from the cabinet, last result. */
  seats: number; score: number[]; out: boolean[]; gone: boolean[]; result: (Result | null)[];
  /** This race's riders: the players still in (Rider.seat), then the computer's. */
  riders: Rider[]; over: boolean;
  /** Points just won, floating off a player's bike: whose, what, and how long they've left. */
  pops: { seat: number; text: string; t: number }[];
}

export const trackNow = (s: MotoState): Track => trackOf(TRACKS[s.track % TRACKS.length]);
export const qualNow = (s: MotoState) => Math.round(trackNow(s).qual * 0.95 ** s.loop * 10) / 10;
/** A seat's bike this race (none once they're out). */
export const riderOf = (s: MotoState, seat: number) => s.riders.find((r) => r.seat === seat);

function grid(s: MotoState): void {
  // The players still in, then the computer riders, each to a gate in a shuffled order.
  const gates = Array.from({ length: LANES }, (_, i) => i);
  for (let i = LANES - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [gates[i], gates[j]] = [gates[j], gates[i]]; }
  s.riders = [];
  for (let seat = 0; seat < s.seats; seat++) if (!s.out[seat]) s.riders.push(newRider(gates[s.riders.length], seat, seat));
  for (let i = 0; s.riders.length < FIELD; i++) s.riders.push(newRider(gates[s.riders.length], -1, s.seats + i));
  s.riders.forEach((r, i) => { r.x -= (i % 2) * 1.5; });
  s.phase = 'grid'; s.timer = GRID; s.raceT = 0; s.pops = [];
}

function add(s: MotoState, seat: number, pts: number, text: string): void {
  s.score[seat] += pts;
  if (text) s.pops.push({ seat, text, t: 1.2 });
}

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

/** The flag: each player's time against the time to beat; under it, the bonus and the next track. */
function finish(s: MotoState): void {
  const qual = qualNow(s), done = (r: Rider) => (r.done >= 0 ? r.done : Infinity);
  for (const r of s.riders) {
    if (r.seat < 0) continue;
    const time = r.done >= 0 ? r.done * STEP : Infinity, made = time <= qual && !s.gone[r.seat];
    const place = 1 + s.riders.filter((o) => o !== r && done(o) < done(r)).length;
    const bonus = made ? PTS.finish + Math.floor((qual - time) * 10) * PTS.perTenthUnder + (place === 1 ? PTS.first : 0) : 0;
    s.score[r.seat] += bonus;
    s.result[r.seat] = { time, place, made, bonus };
    if (!made) s.out[r.seat] = true;
  }
  s.phase = 'result'; s.timer = RESULT;
}

const IDLE: PadIn = { x: 0, y: 0, a: false, b: false };

export const MOTO: ArcadeGame<MotoState> = {
  id: 'moto',
  name: 'HOLESHOT',
  genre: 'Motocross',
  colors: { main: '#ff8a1f', accent: '#1f6fff' },
  howTo: ['A: THROTTLE   B: TURBO, WATCH THE HEAT', 'STICK UP/DOWN: CHANGE LANE', 'STICK BACK/FORWARD: TILT THE BIKE', 'LAND ON THE ANGLE OF THE DIRT', 'PUDDLES COOL THE ENGINE'],
  w: 320, h: 200,
  maxPerSec: 400,
  players: MAX_SEATS,
  seed: [['MOX', 40000], ['DRT', 30000], ['REV', 23000], ['BRP', 17000], ['KIK', 13000], ['LAP', 10000], ['MUD', 7500], ['FLY', 5000], ['WHO', 3000], ['RUT', 1500]],
  start(seed, players = 1) {
    const n = Math.max(1, Math.min(MAX_SEATS, Math.floor(players))), each = <T>(v: T) => Array.from({ length: n }, () => v);
    const s: MotoState = {
      rng: seed | 0, t: 0, track: 0, loop: 0, phase: 'grid', timer: GRID, raceT: 0,
      seats: n, score: each(0), out: each(false), gone: each(false), result: each(null), riders: [], over: false, pops: [],
    };
    grid(s);
    return s;
  },
  step(s, input, others) {
    if (s.over) return;
    s.t++;
    for (const p of s.pops) p.t -= STEP;
    s.pops = s.pops.filter((p) => p.t > 0);
    if (s.phase === 'grid') { if (--s.timer <= 0) s.phase = 'race'; return; }
    if (s.phase === 'result') {
      if (--s.timer > 0) return;
      if (s.out.every(Boolean)) { s.over = true; return; }
      s.track++;
      if (s.track % TRACKS.length === 0) s.loop++;
      grid(s);
      return;
    }
    const t = trackNow(s), pads = [input, ...(others ?? [])];
    s.raceT++;
    let cpu = 0;
    for (const r of s.riders) {
      if (r.done >= 0) continue;
      const was = r.wheelies;
      const ai = r.seat < 0 ? CPU[cpu++ % CPU.length] : s.gone[r.seat] ? AWAY : null;
      const pad = ai ? riderAI(r, t, s.riders, ai.skill + Math.min(0.3, s.track * 0.05), ai.bias) : pads[r.seat] ?? IDLE;
      stepRider(r, t, pad, STEP);
      if (r.seat >= 0) {
        if (r.landed === 'perfect') add(s, r.seat, PTS.perfect, 'PERFECT');
        const tens = Math.floor(r.wheelies / 10) - Math.floor(was / 10);
        if (tens > 0) add(s, r.seat, tens * PTS.wheelie10m, '');
      }
      if (r.x >= t.length - 10) r.done = s.raceT;
    }
    collide(s, t);
    // The flag falls when every player's across the line (or out of time to make it).
    const players = s.riders.filter((r) => r.seat >= 0);
    if (players.every((r) => r.done >= 0) || s.raceT * STEP > qualNow(s) + 12) finish(s);
  },
  // A player who's left the cabinet: their bike rides itself to the flag, and then they're out.
  leave(s, seat) {
    if (seat < s.seats) s.gone[seat] = true;
  },
  over: (s) => s.over,
  score: (s, seat = 0) => s.score[seat] ?? 0,
  demo: (s) => {
    const me = riderOf(s, 0);
    return s.phase === 'race' && me ? riderAI(me, trackNow(s), s.riders, 1, 0) : IDLE;
  },
};
