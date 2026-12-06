// Yard hedges (render/hedgeView.ts): heard as someone pushes through one or a car breaks through,
// and a break is felt in your own car, a soft shove (a hedge gives) on its springs.
import type { Sound } from '../audio/sound';
import type { HedgeView } from '../render/hedgeView';
import { jolt, type Ride } from '../render/vehicleRide';

export function hookHedges(hedges: HedgeView, sound: Sound, ownRide: () => Ride | undefined): void {
  hedges.onBreak = (x, y, mine) => {
    sound.play('hedge_break', x, y);
    const r = mine ? ownRide() : undefined;
    if (r) jolt(r, 0.1, -0.3, 0.12 * (Math.random() * 2 - 1));
  };
  hedges.onRustle = (x, y) => sound.play('rustle', x, y);
}
