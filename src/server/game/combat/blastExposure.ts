// A three-dimensional blast samples both sides of the victim; solid cover must block both.
import { flightSolid } from '../../../shared/sim/flightTrace';
import { shotTargets } from './shotTargets';
import type { World } from '../world';
export function blastShield(w: World, x: number, y: number, z: number, tx: number, ty: number, tz: number, half = 0.4, skip = 0, source = 0): boolean {
  const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy), sx = d ? -dy / d * half : half, sy = d ? dx / d * half : 0;
  const blocked = (sign: number) => {
    const r = { x, y, z, dx: dx + sx * sign, dy: dy + sy * sign, dz: tz - z };
    const targets = shotTargets(w, undefined, x, y, r.dx, r.dy, skip);
    const h = flightSolid(w.statics, r, source ? targets.filter(t => t.id !== source) : targets);
    return h !== null && h.t < 1 - 1e-6;
  };
  return blocked(-1) && blocked(1);
}
