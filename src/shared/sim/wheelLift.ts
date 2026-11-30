import type { VehicleSpec } from '../packs/types';

/** Distance from the vehicle centre to the specified axle, positive towards the nose. */
export function towAxle(spec: VehicleSpec, end: 1 | -1): number {
  return spec.length * end * (spec.towAxles?.[end === 1 ? 0 : 1] ?? 0.33);
}


// The flatbed model runs from -0.50 to +0.14 of its chassis. The winch
// centres the load 1.5 m aft of the truck centre.
export function fitsFlatbed(load: VehicleSpec, truck: VehicleSpec): boolean {
  const halfLength = Math.min(0.50 * truck.length - 1.5, 0.14 * truck.length + 1.5);
  return !load.trailer && load.length <= 2 * halfLength && load.width <= truck.width;
}
