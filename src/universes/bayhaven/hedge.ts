// Bayhaven's yard hedges (shared/world/hedges.ts): clipped privet, dense enough that you push through
// on foot at a crawl, and a car slows hard in it or breaks through fast and loses most of its speed.
import type { HedgeSpec } from '../../shared/packs/types';

export const HEDGE: HedgeSpec = {
  footPace: 0.25,
  drag: 2.6, dragSpeed: 6,
  breakSpeed: 9, keep: 0.35,
  refMass: 1400, light: 1.8, heavy: 0.3,
  wearPerMeter: 0.16,
  carDamage: 8,
  regrowDays: 3,
};
