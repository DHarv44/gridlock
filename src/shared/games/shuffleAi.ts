// A regular's throw at shuffleboard (server systems/barShuffle.ts): try a spread of slides on a copy
// of the board (draw to the 3, sit safe in the 2, knock their weight off, tap it and stick), keep the
// one that leaves the frame best for them, then miss it by as much as their skill says.
import { DMAX, frameScore, R, sideOf, simulate, slide, SPAN_Y, START_X, THREE, TWO, type Weight, zoneOf } from './shuffleboard';
import { nextWeight, type ShuffleGame } from './shuffleRules';

export interface ShufflePlan { y: number; angle: number; power: number }

/** The power that stops a weight at `x` down an empty board. */
export const powerTo = (x: number) => (x - START_X) / DMAX;

/** How the board stands for `side`: what the frame would score (theirs counts against), and a
 *  little for each weight more than the other side has on it (guards and backups). */
function value(ws: Weight[], side: number): number {
  const live = ws.filter((q) => q.on && zoneOf(q.x) > 0);
  const f = frameScore(live);
  const mine = live.filter((q) => sideOf(q.n) === side).length;
  return (f.side === side ? f.points : f.side >= 0 ? -f.points : 0) + 0.15 * (mine - (live.length - mine));
}

/** What a slide would leave. */
export function tryPlan(s: ShuffleGame, p: ShufflePlan): Weight[] {
  const ws = s.weights.map((q) => ({ ...q }));
  simulate(ws, nextWeight(s), slide(p.y, p.angle, p.power));
  return ws;
}

export function aiSlide(s: ShuffleGame, skill: number, rand: () => number): ShufflePlan {
  const me = s.turn, plans: ShufflePlan[] = [];
  for (const y of [-0.15, -0.07, 0, 0.07, 0.15]) {
    plans.push({ y, angle: 0, power: powerTo(THREE + R + 0.05) }, { y, angle: 0, power: powerTo(TWO + R + 0.12) });
  }
  for (const q of s.weights.filter((w) => sideOf(w.n) !== me)) {
    for (const dy of [0, -0.014, 0.014]) {
      const y = Math.max(-SPAN_Y, Math.min(SPAN_Y, q.y + dy));
      // Straight down at it from in line, or angled in from the middle.
      plans.push({ y, angle: 0, power: 0.98 }, { y, angle: 0, power: powerTo(q.x) + 0.09 });
      const a = Math.atan2(q.y + dy, q.x - START_X);
      plans.push({ y: 0, angle: a, power: 0.98 });
    }
  }
  let best = plans[0], bestV = -Infinity;
  for (const p of plans) {
    const v = value(tryPlan(s, p), me);
    if (v > bestV) { bestV = v; best = p; }
  }
  // A miss as big as the regular's skill lets it be.
  const g = () => (rand() + rand() + rand() + rand() - 2) * 1.22;
  const off = 1 - Math.max(0, Math.min(1, skill));
  return {
    y: best.y + g() * 0.01 * off,
    angle: best.angle + g() * (0.002 + 0.016 * off),
    power: Math.max(0.02, best.power * (1 + g() * (0.008 + 0.06 * off))),
  };
}
