// Which parts a hit wears (shared/sim/parts.ts): those on the side it lands. A front-end smash
// stoves in the radiator and bends the steering; a rear-ender gets the brake lines and the back
// tires; a side hit the tires on that side and the steering. Bullets can puncture a tire. Only
// wheeled vehicles have them.
import { RULES } from '../../../shared/packs';
import { armorOf } from '../../../shared/garage';
import { FX } from '../../../shared/protocol';
import type { Vehicle } from '../entities';
import type { World } from '../world';

type Wears = { radiator?: number; brakes?: number; steering?: number; tyres?: [number, number, number, number] };
/** Each part's share of a hit by side (0 front, 1 rear, 2 left, 3 right: damage.ts sideFacing). */
const BY_SIDE: Wears[] = [
  { radiator: 1, steering: 0.6, tyres: [0.35, 0.35, 0, 0] },
  { brakes: 0.5, tyres: [0, 0, 0.35, 0.35] },
  { steering: 0.4, tyres: [0.5, 0, 0.5, 0] },
  { steering: 0.4, tyres: [0, 0.5, 0, 0.5] },
];
/** The tires a bullet from each side could find. */
const EXPOSED = [[0, 1], [2, 3], [0, 2], [1, 3]];

/** Wears `v`'s parts on `side` by a hit of `amount`; `shot`: a bullet, which may puncture a tire. */
export function wearParts(w: World, v: Vehicle, amount: number, side: number, shot: boolean): void {
  if (v.spec.movement !== 'wheels') return;
  const k = (amount / v.spec.hp) * RULES.partWear, by = BY_SIDE[side], p = v.parts;
  const take = (n: number, share = 0) => Math.max(0, n - k * share);
  p.radiator = take(p.radiator, by.radiator);
  p.brakes = take(p.brakes, by.brakes);
  p.steering = take(p.steering, by.steering);
  // Run-flats (armor fitted at the garage: shared/garage.ts armorOf) wear a third as fast and
  // don't puncture.
  const runFlats = !!armorOf(v.spec, v.mods)?.runFlats;
  if (by.tyres) for (let i = 0; i < 4; i++) p.tyres[i] = take(p.tyres[i], by.tyres[i] * (runFlats ? 0.33 : 1));
  if (shot && !runFlats && w.rng.chance(RULES.puncture)) {
    const tyres = EXPOSED[side], i = tyres[w.rng.next() < 0.5 ? 0 : 1];
    if (p.tyres[i] > 0) blowout(w, v, i, false);
    p.tyres[i] = 0;
  }
}

/** Tire `i` (0 front left, 1 front right, 2 rear left, 3 rear right) goes with a bang and a rush of
 *  air (FX.Blowout); `cooked`: a burnout's (a bigger cloud of smoke). */
export function blowout(w: World, v: Vehicle, i: number, cooked: boolean): void {
  const b = v.body, c = Math.cos(b.angle), s = Math.sin(b.angle);
  const along = (i < 2 ? 0.33 : -0.33) * v.spec.length, across = (i % 2 ? 1 : -1) * (v.spec.width / 2 - 0.25);
  const x = b.x + c * along - s * across, y = b.y + s * along + c * across;
  w.emit(FX.Blowout, Math.round(x * 10) / 10, Math.round(y * 10) / 10, v.id, cooked ? 1 : 0);
}
