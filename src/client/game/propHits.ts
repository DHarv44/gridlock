// Street furniture hit (render/breakables.ts, shared/world/breakables.ts): heard wherever it happens,
// and felt in your own car. Knocked over, a clank (the posts that spark already have the server's
// crash); run into too slowly to go over, a dull thunk. Either jolts your car's body on its springs
// (render/vehicleRide.ts), and your eyes with it, at the wheel or behind it.
import { STREET_PROPS } from '../../shared/packs';
import type { Sound } from '../audio/sound';
import type { StreetPropsView } from '../render/breakables';
import { jolt, type Ride } from '../render/vehicleRide';
import type { Predictor } from './predict';

/** A thunk needs this much speed into the prop (m/s); at THUNK_FULL it's the hardest jolt. */
const THUNK_MIN = 0.8, THUNK_FULL = 5;

const wobble = () => Math.random() * 2 - 1;

export function hookPropHits(furniture: StreetPropsView, predict: Predictor, sound: Sound, ownRide: () => Ride | undefined): void {
  furniture.onHit = (i, mine) => {
    const p = furniture.props.list[i], spec = STREET_PROPS[p.kind];
    if (spec.fx !== 'spark') sound.play('knock', p.x, p.y);
    const r = mine ? ownRide() : undefined;
    // The heavier the thing, the harder the knock (its damage to the car stands in for its heft).
    const k = Math.min(1, 0.25 + spec.carDamage / 16);
    if (r) jolt(r, 0.22 * k, -0.45 * k, 0.3 * k * wobble());
  };
  predict.onBlocked = (i, into) => {
    if (into < THUNK_MIN) return;
    const p = furniture.props.list[i];
    sound.play('thunk', p.x, p.y);
    const r = ownRide(), k = Math.min(1, into / THUNK_FULL);
    if (r) jolt(r, 0.12 * k, -0.8 * k, 0.25 * k * wobble());
  };
}
