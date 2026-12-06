import type { ChoirSpec } from '../../shared/packs/types';

/** The Bayhaven Children's Home Choir (docs/SPRINT.md 49): the Home's kids out caroling in December
 *  (their songs are in Holiday FM's Christmas folder: radio.ts RADIO_MONTHS) with one of the staff,
 *  singing their own songs door to door in the quiet streets. Walk up to them and El Gordo is next
 *  (El Gordo de Navidad, docs/SANTA.md, is asked of you after it, once that mission exists). */
export const CHOIR: ChoirSpec = {
  station: 'holliday',
  artist: "Bayhaven Children's Home Choir",
  feature: 'El Gordo',
  leader: 'civilian',
  kids: [4, 6],
  doors: [2, 4],
  hours: [15 * 60, 19 * 60],
  perDay: 2,
  zones: ['residential', 'suburbs'],
};
