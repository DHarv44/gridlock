// The parks' skating rinks (world/rinks.ts places them; art/rink_pieces.py is the kit): ice through
// the snowy months, a roller court the rest of the year, skates to rent or buy at the hut, and the
// city's skaters going round under the park lamps.
import type { RinkSpec } from '../../shared/packs/types';

export const RINK: RinkSpec = {
  name: 'Skating rink',
  icon: { color: '#9fdcf5', glyph: 'skate', label: 'Skating rink', group: 'sights' },
  length: 32, width: 16, corner: 4,
  ice: [12, 1, 2],
  models: { board: 'rink_board', gate: 'rink_gate', corner: 'rink_corner', ice: 'rink_ice', court: 'rink_court', hut: 'skate_hut', bench: 'rink_bench' },
  rent: 8, buy: 90, skates: 'skates',
  // Holiday songs in December, funk for the roller disco the rest of the year.
  music: ['holliday', 'trunk'],
  skate: { top: 8.5, push: 4.5, glide: 0.18, stop: 9, carve: 2.6, fall: 6.5, roll: 2.2 },
  skaters: 10, kids: 0.35,
};
