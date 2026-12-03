// A bar regular's eight-ball (games/poolRules.ts): for every ball it may hit and every pocket, the cut
// that sends it there (aim the cue ball at the "ghost ball" touching it on the far side from the
// pocket), kept if nothing's in the way; the likeliest few are tried out on a copy of the table and
// the best one played, with the shaky hand its skill gives it (0 a beginner .. 1 a hustler).
// Nothing pottable: a soft safety at the nearest legal ball. Ball in hand: the spot behind the best
// straight-in shot.
import { type Ball, HEAD_X, L, placeable, POCKETS, R, simulate, strike, type Strike, W } from './pool';
import { afterShot, type EightBall, legalFirst } from './poolRules';

interface Plan { angle: number; power: number; spin: number; score: number }

const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(bx - ax, by - ay);
/** Is the way from a to b clear of every ball but these, for a ball rolling along it? */
function clear(balls: Ball[], ax: number, ay: number, bx: number, by: number, skip: number[]): boolean {
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy || 1;
  return balls.every((q) => {
    if (!q.on || skip.includes(q.n)) return true;
    const t = Math.max(0, Math.min(1, ((q.x - ax) * dx + (q.y - ay) * dy) / len2));
    return dist(q.x, q.y, ax + dx * t, ay + dy * t) >= 2 * R - 0.001;
  });
}

/** The cue ball's speed for an object ball that has `toPocket` m to roll, `toGhost` m away, at this cut. */
function powerFor(toGhost: number, toPocket: number, cos: number): number {
  const need = (0.55 + Math.sqrt(0.75 * toPocket)) / Math.max(0.35, cos) + Math.sqrt(0.7 * toGhost);
  const v = Math.min(5.5, need);
  return Math.max(0.05, Math.min(1, ((v - 0.25) / 6.25) ** (1 / 1.6)));
}

/** Every pot on offer, best first. */
function pots(s: EightBall): Plan[] {
  const cue = s.balls.find((b) => b.n === 0 && b.on);
  if (!cue) return [];
  const ok = legalFirst(s), out: Plan[] = [];
  for (const b of s.balls) {
    if (!b.on || b.n === 0 || !ok(b.n)) continue;
    for (const p of POCKETS) {
      const toP = dist(b.x, b.y, p.x, p.y);
      const ux = (p.x - b.x) / toP, uy = (p.y - b.y) / toP;
      const gx = b.x - ux * 2 * R, gy = b.y - uy * 2 * R;
      const toG = dist(cue.x, cue.y, gx, gy);
      const cx = (gx - cue.x) / toG, cy = (gy - cue.y) / toG, cos = cx * ux + cy * uy;
      if (cos < 0.3) continue;
      if (!clear(s.balls, cue.x, cue.y, gx, gy, [0, b.n]) || !clear(s.balls, b.x, b.y, p.x, p.y, [b.n])) continue;
      out.push({ angle: Math.atan2(cy, cx), power: powerFor(toG, toP, cos), spin: 0, score: cos * cos / (0.4 + toG + toP) });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

/** How a shot turned out for the shooter: keeps the table (good), hands it over, fouls, loses. */
function judge(s: EightBall, st: Strike): number {
  const copy: EightBall = { ...s, groups: [...s.groups], balls: s.balls.map((b) => ({ ...b })) };
  const ev = simulate(copy.balls, st);
  const me = s.turn;
  afterShot(copy, ev, ['a', 'b']);
  if (copy.winner === me) return 10;
  if (copy.winner >= 0) return -10;
  if (copy.hand) return -2;
  return copy.turn === me ? 3 : 0;
}

/** The regular's shot: [angle, power, spin]. `rand` gives 0..1. */
export function aiShot(s: EightBall, skill: number, rand: () => number): Plan {
  const cue = s.balls.find((b) => b.n === 0 && b.on)!;
  if (s.breakShot) {
    const apex = s.balls.filter((b) => b.on && b.n !== 0).sort((a, b) => a.x - b.x)[0];
    return wobble({ angle: Math.atan2(apex.y - cue.y, apex.x - cue.x), power: 0.85 + 0.15 * skill, spin: 0, score: 0 }, skill * 0.6 + 0.3, rand);
  }
  // The likeliest pots, tried out with a little follow or draw too.
  let best: Plan | null = null, bestScore = -Infinity;
  for (const p of pots(s).slice(0, 6)) {
    for (const spin of [0, 0.4, -0.4]) {
      const score = judge(s, strike(p.angle, p.power, spin)) + p.score;
      if (score > bestScore) { bestScore = score; best = { ...p, spin }; }
    }
  }
  if (best && bestScore > 1) return wobble(best, skill, rand);
  // A safety: roll up to the nearest ball it may hit.
  const ok = legalFirst(s);
  const near = s.balls.filter((b) => b.on && b.n !== 0 && ok(b.n)).sort((a, b) => dist(cue.x, cue.y, a.x, a.y) - dist(cue.x, cue.y, b.x, b.y))[0];
  const target = near ?? s.balls.find((b) => b.on && b.n !== 0)!;
  const d = dist(cue.x, cue.y, target.x, target.y);
  return wobble({ angle: Math.atan2(target.y - cue.y, target.x - cue.x), power: powerFor(d, 0.4, 1), spin: -0.3, score: 0 }, skill, rand);
}

/** The aim a person of this skill actually gets: off by a fraction of a degree to a few degrees. */
function wobble(p: Plan, skill: number, rand: () => number): Plan {
  const g = (rand() + rand() + rand() - 1.5) / 1.5;
  const off = g * (0.002 + 0.028 * (1 - skill) ** 1.5);
  const pow = p.power * (1 + (rand() - 0.5) * 0.25 * (1 - skill));
  return { ...p, angle: p.angle + off, power: Math.max(0.05, Math.min(1, pow)) };
}

/** Where the regular puts the cue ball with ball in hand: behind the best straight-in pot. */
export function aiPlace(s: EightBall, rand: () => number): { x: number; y: number } {
  const kitchen = s.hand === 'kitchen', others = s.balls.filter((b) => b.n !== 0);
  if (!kitchen) {
    const ok = legalFirst(s);
    let best: { x: number; y: number } | null = null, bestScore = -Infinity;
    for (const b of others) {
      if (!b.on || !ok(b.n)) continue;
      for (const p of POCKETS) {
        const toP = dist(b.x, b.y, p.x, p.y), ux = (p.x - b.x) / toP, uy = (p.y - b.y) / toP;
        const x = b.x - ux * (2 * R + 0.25), y = b.y - uy * (2 * R + 0.25);
        if (!placeable(s.balls, x, y, false) || !clear(s.balls, b.x, b.y, p.x, p.y, [b.n, 0]) || !clear(s.balls, x, y, b.x, b.y, [0, b.n])) continue;
        const score = -toP;
        if (score > bestScore) { bestScore = score; best = { x, y }; }
      }
    }
    if (best) return best;
  }
  for (let k = 0; k < 60; k++) {
    const x = kitchen ? HEAD_X - rand() * (L / 4 - 0.1) : (rand() - 0.5) * (L - 0.2), y = (rand() - 0.5) * (W - 0.2);
    if (placeable(s.balls, x, y, kitchen)) return { x, y };
  }
  return { x: HEAD_X, y: 0 };
}
