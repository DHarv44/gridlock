// HOLESHOT's computer riders (and the attract mode's): throttle on, the turbo while the engine's
// cool enough (a braver rider runs it hotter), out of a lane with something in it ahead, up on the
// back wheel over whoops, and the bike's nose put to the landing's angle in the air. `bias` is how
// far off that angle a rider tends to be.
import type { PadIn } from '../types';
import { G, type Rider } from './rider';
import { groundAt, inWhoops, LANES, patchAt, slopeAt, type Track } from './track';

/** Is lane `l` clear for the next stretch ahead of `r`? */
function clear(r: Rider, t: Track, others: Rider[], l: number): boolean {
  const from = r.x - 0.7, to = r.x + 6 + r.v * 0.6;
  if (t.bales.some((b) => b.lane === l && b.x > from && b.x < to)) return false;
  for (let x = from; x < to; x += 1.5) if (patchAt(t, x, l)?.kind === 'mud') return false;
  return !others.some((o) => o !== r && Math.round(o.laneTo) === l && o.x > from - 1 && o.x < r.x + 5 && (o.stage !== 'ride' || o.v < r.v - 1));
}

export function riderAI(r: Rider, t: Track, others: Rider[], skill: number, bias: number): PadIn {
  const out: PadIn = { x: 0, y: 0, a: true, b: r.stall <= 0 && r.heat < 0.55 + 0.25 * skill };
  if (r.stage !== 'ride') return out;
  if (r.air) {
    // Where it'll come down: follow the flight on until it meets the ground.
    let x = r.x, y = r.y, vy = r.vy;
    for (let i = 0; i < 180 && y > groundAt(t, x); i++) { x += r.v / 60; vy -= G / 60; y += vy / 60; }
    const want = Math.atan(slopeAt(t, x)) + bias;
    out.x = Math.max(-1, Math.min(1, (r.pitch - want) * 4));
    return out;
  }
  const here = Math.round(r.laneTo);
  if (Math.abs(r.lane - r.laneTo) < 0.05 && !clear(r, t, others, here)) {
    for (const d of [1, -1, 2, -2, 3, -3]) {
      const l = here + d;
      if (l >= 0 && l < LANES && clear(r, t, others, l)) { out.y = d > 0 ? 1 : -1; break; }
    }
  }
  // Whoops ahead or under it: ride them on the back wheel. Mud with no way round: off the turbo.
  if (inWhoops(t, r.x + 2) || inWhoops(t, r.x)) out.x = r.wheelie < 0.4 ? -1 : r.wheelie > 0.7 ? 1 : 0;
  if (patchAt(t, r.x + 3, here)?.kind === 'mud') out.b = false;
  return out;
}
