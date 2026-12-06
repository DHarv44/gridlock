// Grounds laid out their own way (VERBS site 'grounds'), by verb: whether a lot will take one,
// and how it's laid out. Any other grounds verb is a zoo (world/grounds.ts).
import type { ServiceSpec, ServiceVerb } from '../packs/types';
import type { Block, Lot, Obstacle } from './cityTypes';
import type { Grounds } from './grounds';
import { knackerFit, layoutKnacker } from './knacker';
import { layoutRanch, ranchFit } from './ranch';
import { junkyardFit, layoutJunkyard } from './junkyard';
import { layoutYard, yardFit } from './worksGrounds';

/** The town so far, for a kind that takes a lot's whole block (world/worksGrounds.ts). */
export interface GroundsTown { lots: Lot[]; blocks: Block[] }

export interface GroundsKind {
  fit(lot: Lot, town: GroundsTown): boolean;
  /** `door`: the service's place (where it's used); `pad`: where a vehicle stops (a bought horse). */
  layout(lot: Lot, spec: ServiceSpec, place: number, obstacles: Obstacle[], town: GroundsTown): { g: Grounds; door: { x: number; y: number }; pad: { x: number; y: number; angle: number } };
}

export const GROUNDS_KINDS: Partial<Record<ServiceVerb, GroundsKind>> = {
  ranch: { fit: ranchFit, layout: layoutRanch },
  knacker: { fit: knackerFit, layout: layoutKnacker },
  junkyard: { fit: junkyardFit, layout: layoutJunkyard },
  yard: { fit: yardFit, layout: layoutYard },
};
