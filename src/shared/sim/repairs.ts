// What a mechanic charges (server systems/mechanic.ts, and the menu that shows it: client
// hud/places.ts): each part by how far gone it is and what the vehicle's worth, from RULES.
import { RULES } from '../packs';
import type { VehicleSpec } from '../packs/types';
import { type Parts, type PartName, tyreCondition } from './parts';

/** A vehicle's state as the mechanic sees it: its health (share of its spec's) and its parts. */
export interface Condition { health: number; parts: Parts }

/** How sound a part is, 0..1 (the engine's its health). */
export function partCondition(c: Condition, n: PartName): number {
  switch (n) {
    case 'engine': return Math.max(0, Math.min(1, c.health));
    case 'tyres': return tyreCondition(c.parts);
    default: return c.parts[n];
  }
}

export const partWorn = (c: Condition, n: PartName): boolean => partCondition(c, n) < 0.995;

/** What each part costs to put back as new, as a share of the vehicle's worth × RULES.repairRate. */
const WEIGHT: Record<PartName, number> = { engine: 1.5, radiator: 0.5, brakes: 0.4, steering: 0.6, tyres: 0.6 };
/** What a vehicle no dealer sells (a bus, a cab) counts as being worth. */
const MIN_WORTH = 8000;

/** The price to fix `n` (0 when there's nothing wrong with it). */
export function repairPrice(spec: VehicleSpec, c: Condition, n: PartName): number {
  const gone = 1 - partCondition(c, n);
  if (gone < 0.005) return 0;
  const raw = Math.max(spec.price, MIN_WORTH) * RULES.repairRate * WEIGHT[n] * gone;
  return Math.round(Math.max(RULES.repairMin, Math.min(RULES.repairMax, raw)) / 5) * 5;
}
