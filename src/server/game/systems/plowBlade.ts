// A plow's blade at work (VehicleSpec.blade, VF.work down): it clears the snow under it, a strip
// its width across the street it's going along, from where it was a tick ago to where it is now
// (roadSnow.ts plowStrips: the street's cuts), whoever's driving, a road crew or a player. Going
// across a street (at a junction) or off the road it leaves no strip.
import { alongOn, offsetOn, stripsBetween } from '../../../shared/sim/snow';
import type { Vehicle } from '../entities';
import type { World } from '../world';
import { plowStrips } from './roadSnow';

/** Its blade must be this square to the street (the cosine of the angle off it) to plow it. */
const SQUARE = 0.7;
/** A blade that's gone further than this (m) in a tick jumped: it starts again from there. */
const JUMP = 10;

/** Where each blade was on its street last tick. */
const last = new WeakMap<Vehicle, { seg: number; along: number; o: number }>();

/** A plow with its blade down, each tick: the street it cleared (its segment id), if any. */
export function bladeWork(w: World, v: Vehicle): number | undefined {
  const blade = v.spec.blade;
  if (!blade || !v.work || v.wrecked) { last.delete(v); return undefined; }
  const b = v.body, c = Math.cos(b.angle), s = Math.sin(b.angle);
  const x = b.x + c * blade.ahead, y = b.y + s * blade.ahead;
  if (!w.map.onRoad(x, y)) { last.delete(v); return undefined; }
  const { seg } = w.map.nearestSegment(x, y);
  const ux = seg.ux ?? (seg.axis === 'h' ? 1 : 0), uy = seg.uy ?? (seg.axis === 'v' ? 1 : 0);
  const square = Math.abs(c * ux + s * uy);
  if (square < SQUARE) { last.delete(v); return undefined; }
  const along = alongOn(seg, x, y), o = offsetOn(seg, x, y), half = (blade.width / 2) * square;
  const was = last.get(v);
  last.set(v, { seg: seg.id, along, o });
  if (!was || was.seg !== seg.id || Math.abs(along - was.along) > JUMP) return seg.id;
  // (Where it drifts across, the strips it was on and the strips it's on.)
  const strips = stripsBetween(seg, Math.min(o, was.o) - half, Math.max(o, was.o) + half);
  plowStrips(w, seg.id, strips, was.along, along);
  return seg.id;
}

/** A plow someone's driving with its blade down (VF.work, the horn button) plows as a crew's does. */
export function playerPlows(w: World): void {
  for (const pl of w.players.values()) {
    const p = w.peds.get(pl.pid), v = p?.vehicle && p.seat === 0 ? w.vehicles.get(p.vehicle) : undefined;
    if (v?.spec.blade) bladeWork(w, v);
  }
}
