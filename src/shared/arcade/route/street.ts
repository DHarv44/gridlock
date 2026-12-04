// The delivery run's street: twenty lots with a house each side and a crossroads halfway, laid out
// once a game (the same houses every day, the subscribers among them changing), and each morning's
// hazards, paper bundles and the training course past the finish (counts from Paper Route's days).
import { BONUS, BUNDLES_AT_LOTS, DAYS, mirror, OBSTACLES, START_SUBSCRIBERS, STREET } from './data';

export interface House {
  side: 0 | 1; lot: number;
  /** Along the street: its ends, its door, its mailbox. */
  s0: number; s1: number; door: number; box: number;
  kind: number; look: number;
  sub: boolean;
  /** This morning: 0 nothing, 1 on the doorstep, 2 in the mailbox; a window broken. */
  got: 0 | 1 | 2; broken: boolean;
}

export interface Hazard {
  type: string; side: 0 | 1; x: number; s: number; dir: number;
  awake: boolean; stun: number; spent: boolean; timer: number;
  band: [number, number]; tint: number; phase: number;
}

export interface Thing { kind: 'bundle' | 'target' | 'ramp' | 'cone'; x: number; s: number; done: boolean }

/** Where a lot starts along the street. */
export const lotS = (lot: number) => STREET.startRun + lot * STREET.lotLength + (lot >= STREET.intersectionAfter ? STREET.intersectionLength : 0);
export const CROSS_S0 = lotS(STREET.intersectionAfter) - STREET.intersectionLength;
export const CROSS_S1 = lotS(STREET.intersectionAfter);
export const FINISH = lotS(STREET.lots) + STREET.finishRun;
export const BONUS_S0 = FINISH + STREET.bonusGap;
export const BONUS_S1 = BONUS_S0 + STREET.bonusLength;

/** The x of a near-side spot on side `side`. */
export const onSide = (side: number, x: number) => (side ? mirror(x) : x);
/** A near-side band of x on side `side`, low end first. */
function bandOn(side: number, b: [number, number]): [number, number] {
  return side ? [mirror(b[1]), mirror(b[0])] : [b[0], b[1]];
}

export function layHouses(rand: () => number): House[] {
  const out: House[] = [];
  for (let lot = 0; lot < STREET.lots; lot++) for (const side of [0, 1] as const) {
    const kind = Math.floor(rand() * STREET.houses.length), half = Math.min(6.2, STREET.houses[kind]);
    const mid = lotS(lot) + STREET.lotLength / 2;
    out.push({ side, lot, s0: mid - half, s1: mid + half, door: mid, box: mid - half + 0.8, kind, look: Math.floor(rand() * 1000), sub: false, got: 0, broken: false });
  }
  for (let n = 0; n < START_SUBSCRIBERS;) {
    const h = out[Math.floor(rand() * out.length)];
    if (!h.sub) { h.sub = true; n++; }
  }
  return out;
}

/** A morning's hazards, from the day's table (a week on, every day is a Sunday). */
export function layHazards(rand: () => number, day: number): Hazard[] {
  const out: Hazard[] = [];
  const spawn = DAYS[Math.min(day, DAYS.length - 1)].spawn;
  for (const [type, count] of Object.entries(spawn)) {
    const o = OBSTACLES[type];
    for (let i = 0; i < count; i++) {
      const side = (rand() < 0.5 ? 0 : 1) as 0 | 1;
      let s = STREET.startRun + 12 + rand() * (FINISH - STREET.startRun - 24);
      if (o.behaviour !== 'cross' && s > CROSS_S0 - 2 && s < CROSS_S1 + 2) s = CROSS_S1 + 4 + rand() * 20;
      let x: number, dir = o.direction ?? 1, band: [number, number] = [0, 0];
      if (o.behaviour === 'cross') {
        s = CROSS_S0 + 3 + rand() * (STREET.intersectionLength - 6);
        dir = side ? -1 : 1;
        x = side ? mirror(-16) : -16;
      } else if (o.behaviour === 'drive') {
        band = STREET.zones[o.zone];
        x = (band[0] + band[1]) / 2;
      } else {
        band = bandOn(side, STREET.zones[o.zone]);
        x = band[0] + rand() * (band[1] - band[0]);
        // A tire rolls out across the street from its lawn.
        if (o.behaviour === 'roll') dir = side ? -1 : 1;
      }
      out.push({ type, side, x, s, dir, awake: false, stun: 0, spent: false, timer: 0, band, tint: Math.floor(rand() * 8), phase: 0 });
    }
  }
  return out;
}

/** The morning's paper bundles at the curb, and the training course past the finish. */
export function layThings(): Thing[] {
  const out: Thing[] = BUNDLES_AT_LOTS.map((lot, i) => ({ kind: 'bundle' as const, x: onSide(i % 2, -2.6), s: lotS(lot) + STREET.lotLength / 2, done: false }));
  const len = STREET.bonusLength - 12;
  for (let i = 0; i < BONUS.targets; i++) out.push({ kind: 'target', x: onSide(i % 2, -5.5), s: BONUS_S0 + 6 + (i + 0.5) * (len / BONUS.targets), done: false });
  for (let i = 0; i < BONUS.ramps; i++) out.push({ kind: 'ramp', x: STREET.laneLine + (i % 2 ? 2 : -2), s: BONUS_S0 + 10 + (i + 0.5) * (len / BONUS.ramps), done: false });
  for (let i = 0; i < BONUS.cones; i++) out.push({ kind: 'cone', x: STREET.laneLine + (i % 2 ? 1.2 : -1.2) * (i % 3 === 2 ? 2 : 1), s: BONUS_S0 + 4 + (i + 0.5) * (len / BONUS.cones), done: false });
  return out;
}
