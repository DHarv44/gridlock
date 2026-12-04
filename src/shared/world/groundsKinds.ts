// Grounds laid out their own way (VERBS site 'grounds'), by verb: whether a park lot will take one,
// and how it's laid out. Any other grounds verb is a zoo (world/grounds.ts).
import type { ServiceSpec, ServiceVerb } from '../packs/types';
import type { Lot, Obstacle } from './cityTypes';
import type { Grounds } from './grounds';
import { knackerFit, layoutKnacker } from './knacker';
import { layoutRanch, ranchFit } from './ranch';

export interface GroundsKind {
  fit(lot: Lot): boolean;
  /** `door`: the service's place (where it's used); `pad`: where a vehicle stops (a bought horse). */
  layout(lot: Lot, spec: ServiceSpec, place: number, obstacles: Obstacle[]): { g: Grounds; door: { x: number; y: number }; pad: { x: number; y: number; angle: number } };
}

export const GROUNDS_KINDS: Partial<Record<ServiceVerb, GroundsKind>> = {
  ranch: { fit: ranchFit, layout: layoutRanch },
  knacker: { fit: knackerFit, layout: layoutKnacker },
};
