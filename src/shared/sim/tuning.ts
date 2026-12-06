// What a car's fitted parts do to how it drives (packs CarPart.tune): its spec, made over, part by part.
// Shared and pure: the server drives a car on it (systems/movement.ts, players.ts) and the driver's
// prediction does the same (client game/predict.ts), so a tuned car predicts exactly. Snow comes
// after (sim/snow.ts snowSpec reads the tuned `traction`).
import { CAR_PARTS } from '../packs';
import type { CarMods, PartTune, VehicleSpec } from '../packs';
import { fitted, nitroOf } from '../garage';

const cache = new WeakMap<VehicleSpec, Map<string, VehicleSpec>>();

/** The spec a car drives with, its parts fitted (the same object for the same parts). */
export function tunedSpec(spec: VehicleSpec, mods: CarMods | undefined): VehicleSpec {
  if (!mods) return spec;
  const tunes = CAR_PARTS.filter((p) => p.tune && !p.stock && fitted(spec, mods, p.slot) === p);
  if (!tunes.length) return spec;
  const key = tunes.map((p) => p.id).join(',');
  let m = cache.get(spec);
  if (!m) cache.set(spec, (m = new Map()));
  let out = m.get(key);
  if (!out) {
    out = { ...spec };
    for (const p of tunes) apply(out, p.tune!);
    m.set(key, out);
  }
  return out;
}

function apply(s: VehicleSpec, t: PartTune): void {
  s.grip *= t.grip ?? 1;
  s.traction = (s.traction ?? 1) * (t.traction ?? 1);
  s.accel *= t.accel ?? 1;
  s.maxSpeed *= t.maxSpeed ?? 1;
  if (t.topSpeed) s.maxSpeed = Math.min(s.maxSpeed, t.topSpeed);
  s.turnRate *= t.turnRate ?? 1;
  s.brake *= t.brake ?? 1;
  s.mass *= t.mass ?? 1;
  if (t.turnIn) s.turnIn = Math.max(0, Math.min(0.75, (s.turnIn ?? 0.15) + t.turnIn));
}

/** On nitrous this step: a kit fitted, gas down, the gallop action held and something in the bottle. */
export function nitroOn(spec: VehicleSpec, mods: CarMods | undefined, held: boolean, throttle: number): boolean {
  return held && throttle > 0 && (mods?.nitro ?? 0) > 0 && !!nitroOf(spec, mods);
}

const boostCache = new WeakMap<VehicleSpec, VehicleSpec>();
/** The spec it drives with this step: tuned, and boosted while it's on nitrous. */
export function driveSpec(spec: VehicleSpec, mods: CarMods | undefined, held: boolean, throttle: number): VehicleSpec {
  const tuned = tunedSpec(spec, mods);
  if (!nitroOn(spec, mods, held, throttle)) return tuned;
  let out = boostCache.get(tuned);
  if (!out) {
    const n = nitroOf(spec, mods)!;
    boostCache.set(tuned, (out = { ...tuned, accel: tuned.accel * n.accel, maxSpeed: tuned.maxSpeed * n.maxSpeed }));
  }
  return out;
}

/** How loud its tires are on a bare road (chains clatter, studs buzz): 0 quiet. */
export function tireNoise(spec: VehicleSpec, mods: CarMods | undefined): number {
  return fitted(spec, mods, 'tires')?.tune?.noise ?? 0;
}
