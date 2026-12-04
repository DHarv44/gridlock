// Bayhaven's town squares (world/squares.ts): the old one in the Old Quarter, where the courthouse
// and city hall will face it, and Lantern Square in midtown.
import type { SquareSpec } from '../../shared/packs/types';

export const SQUARES: SquareSpec[] = [
  { name: 'Founders Square', district: 'Old Quarter', monument: 'memorial', features: ['bandstand', 'fountain'], clock: true },
  { name: 'Lantern Square', district: 'Lantern Square', monument: 'statue', features: ['fountain'], clock: true },
];
