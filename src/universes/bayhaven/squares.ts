// Bayhaven's town squares (world/squares.ts): the old one in the Old Quarter and Lantern Square in
// midtown, the civic offices facing them (places.ts). Founders Square's market is twice a week,
// Lantern Square's farmers' market on the seventh day (world/market.ts).
import type { SquareSpec } from '../../shared/packs/types';

export const SQUARES: SquareSpec[] = [
  { name: 'Founders Square', district: 'Old Quarter', monument: 'memorial', features: ['bandstand', 'fountain'], clock: true,
    market: { name: 'Founders Market', days: [2, 5], open: 7, close: 14 } },
  { name: 'Lantern Square', district: 'Lantern Square', monument: 'statue', features: ['fountain'], clock: true,
    market: { name: 'Farmers\' market', days: [6], open: 8, close: 13 } },
];
