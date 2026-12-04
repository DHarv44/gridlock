// MUDLINE, the arcade's off-road racer (its look: client/arcade/racer/), a lighter cabinet version
// of the user's own game (T:/Dev/mudline): stadium trucks round a single-screen dirt track, three
// laps, you against three computer drivers. The four circuits come round in turn. Each race pays its
// place, plus whatever cash you pick up on the track; finish first or second and the pit crew bolts
// on the next upgrade, in a fixed order. Finish last and it's game over.
import { type ArcadeGame, type PadIn, STEP } from '../types';
import { aiControls } from './ai';
import { type Entry, Race } from './race';
import { SCREEN_H, SCREEN_W, trackOf } from './track';
import { TRACKS } from './tracks';
import type { Controls, Stats, Truck } from './truck';

/** MUDLINE's stadium truck. */
const STADIUM: Stats = { top: 92, accel: 78, grip: 5, turn: 3.5, mud: 0.5, land: 0.78, whoop: 0.955, jump: 1, air: 1.2, mass: 1, boost: 1.5, boostTime: 1.1 };
const CPU_NAMES = ['TEX', 'ROXY', 'DIESEL'];
/** What each place pays. */
export const PRIZE = [3000, 2000, 1000, 0];
/** The pit crew's upgrades, in the order they come. */
export const UPGRADES: { name: string; add: Partial<Stats>; nitro?: number }[] = [
  { name: 'BIG TYRES', add: { grip: 0.8, turn: 0.25 } },
  { name: 'HOT ENGINE', add: { accel: 12 } },
  { name: 'LONG SHOCKS', add: { land: 0.08, whoop: 0.02, mud: 0.06 } },
  { name: 'TALL GEARS', add: { top: 7 } },
  { name: 'NITRO RACK', add: {}, nitro: 2 },
];
const SUB = 2, NITRO = 3, RESULT = 4 * 60;

export interface RacerState {
  seed: number;
  /** Races run (the next track is this one, round the four). */
  round: number;
  score: number;
  ups: number;
  race: Race;
  stage: 'race' | 'result';
  wait: number;
  /** The last race's place, what it paid in all, the upgrade it earned (if any). */
  place: number; paid: number; earned: string;
  over: boolean;
}

function playerStats(ups: number): Stats {
  const s = { ...STADIUM };
  for (const u of UPGRADES.slice(0, ups)) for (const [k, v] of Object.entries(u.add)) s[k as keyof Stats] += v;
  return s;
}

function newRace(s: RacerState): void {
  const def = TRACKS[s.round % TRACKS.length];
  // The computer drivers find a little more each round.
  const hard = 1 + Math.min(8, s.round) * 0.025;
  const cpu: Stats = { ...STADIUM, top: STADIUM.top * hard, accel: STADIUM.accel * hard };
  const nitro = NITRO + UPGRADES.slice(0, s.ups).reduce((n, u) => n + (u.nitro ?? 0), 0);
  const entries: Entry[] = [
    { slot: 0, human: true, name: '1UP', color: 0, stats: playerStats(s.ups), nitro },
    ...CPU_NAMES.map((name, i) => ({ slot: i + 1, human: false, name, color: i + 1, stats: cpu, nitro: NITRO })),
  ];
  s.race = new Race(trackOf(def), entries, def.laps, (s.seed * 31 + s.round * 7919) | 0);
  s.stage = 'race';
}

export const you = (s: RacerState): Truck => s.race.trucks[0];

function controls(p: PadIn): Controls {
  return { steer: p.x, gas: p.a || p.y < -0.5 ? 1 : 0, brake: p.y > 0.5 ? 1 : 0, nitro: p.b };
}

export const RACER: ArcadeGame<RacerState> = {
  id: 'racer', name: 'MUDLINE', genre: 'Off-road racer',
  colors: { main: '#f4cc30', accent: '#de302c' },
  howTo: ['STICK STEERS, BUTTON A GAS', 'BUTTON B NITRO, DOWN BRAKES', 'FINISH LAST AND IT\'S OVER'],
  w: SCREEN_W, h: SCREEN_H,
  maxPerSec: 300,
  seed: [['MOJ', 30000], ['TEX', 25000], ['RXY', 21000], ['DSL', 17500], ['BUD', 14000], ['ACE', 11000], ['JOE', 8500], ['KAY', 6000], ['LEE', 4500], ['VIN', 3000]],

  start(seed) {
    const s = { seed, round: 0, score: 0, ups: 0, wait: 0, place: -1, paid: 0, earned: '', over: false } as RacerState;
    newRace(s);
    return s;
  },

  step(s, input) {
    if (s.over) return;
    if (s.stage === 'result') {
      if (--s.wait > 0) return;
      if (s.place === 3) { s.over = true; return; }
      s.round++;
      newRace(s);
      return;
    }
    const c = controls(input);
    for (let i = 0; i < SUB; i++) s.race.step(STEP / SUB, () => c);
    if (s.race.phase === 'done') {
      const me = you(s);
      s.place = me.place;
      s.paid = PRIZE[me.place] + me.cash;
      s.score += s.paid;
      s.earned = me.place <= 1 && s.ups < UPGRADES.length ? UPGRADES[s.ups++].name : '';
      s.stage = 'result';
      s.wait = RESULT;
    }
  },

  over: (s) => s.over,
  score: (s) => s.score,

  demo(s) {
    if (s.stage !== 'race') return { x: 0, y: 0, a: false, b: false };
    const c = aiControls(you(s), s.race, STEP);
    return { x: c.steer, y: c.brake > 0 ? 1 : 0, a: c.gas > 0, b: c.nitro } satisfies PadIn;
  },
};
